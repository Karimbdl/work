import { loadAvatarProfile, saveAvatarProfile } from "./avatarProfile";
import { academyFlagCompleted } from "./academyBasics";

export type MissionId = "ghost_intake" | "open_relay" | "identity_null";

type StepKind =
  | "command_seen"
  | "path_reached"
  | "file_read"
  | "token_submitted"
  | "multi_source_confirmed"
  | "file_deleted_exact";

type MissionStep = {
  id: string;
  objective: string;
  validator: {
    kind: StepKind;
    value: string;
  };
  hints: {
    level1: string;
    level2: string;
    level3: string;
  };
};

type MissionDefinition = {
  id: MissionId;
  title: string;
  briefing: string;
  prerequisites: string[];
  steps: MissionStep[];
  rewards: {
    credits: number;
    heatDelta: number;
    flagsSet: string[];
  };
  worldReactions: {
    successMessage: string;
    hopeMessage: string;
  };
};

export type MissionRuntimeState = {
  activeMissionId: MissionId | null;
  stepIndex: number;
  hintLevel: 0 | 1 | 2 | 3;
  flags: string[];
  evidence: string[];
};

export type MissionEvent =
  | { type: "command_seen"; value: string }
  | { type: "path_reached"; value: string }
  | { type: "file_read"; value: string }
  | { type: "token_submitted"; value: string }
  | { type: "multi_source_confirmed"; value: string }
  | { type: "file_deleted_exact"; value: string };

export type MissionProgressResult = {
  message?: string;
  hopeMessage?: string;
  stepAdvanced: boolean;
  missionCompleted: boolean;
  missionFailed: boolean;
};

const STORAGE_KEY = "h2s.mission.runtime";

const MISSION_DEFINITIONS: Record<MissionId, MissionDefinition> = {
  ghost_intake: {
    id: "ghost_intake",
    title: "Ghost Intake",
    briefing:
      "Prouve que tu sais lire un systeme. Trouve le protocole intake et remonte le code de validation.",
    prerequisites: ["academy_networking_completed", "academy_os_completed"],
    steps: [
      {
        id: "gi_open_terminal",
        objective: "Executer une commande de reperage (pwd ou ls)",
        validator: { kind: "command_seen", value: "pwd|ls" },
        hints: {
          level1: "Commence par voir ou tu es.",
          level2: "Utilise pwd puis ls.",
          level3: "Tape pwd, puis ls."
        }
      },
      {
        id: "gi_reach_intake_path",
        objective: "Atteindre /home/operator/ops/intake",
        validator: { kind: "path_reached", value: "/home/operator/ops/intake" },
        hints: {
          level1: "Cherche dans ops.",
          level2: "Le dossier cible est intake.",
          level3: "cd /home/operator/ops/intake"
        }
      },
      {
        id: "gi_read_target_file",
        objective: "Lire /home/operator/ops/intake/notes.txt",
        validator: { kind: "file_read", value: "/home/operator/ops/intake/notes.txt" },
        hints: {
          level1: "Lis les fichiers du dossier.",
          level2: "Le fichier utile est notes.txt.",
          level3: "cat /home/operator/ops/intake/notes.txt"
        }
      },
      {
        id: "gi_submit_flag",
        objective: "Soumettre FLAG_GHOST_INTAKE_A1",
        validator: { kind: "token_submitted", value: "FLAG_GHOST_INTAKE_A1" },
        hints: {
          level1: "Soumets le code trouve.",
          level2: "La commande attend submit FLAG...",
          level3: "submit FLAG_GHOST_INTAKE_A1"
        }
      }
    ],
    rewards: {
      credits: 150,
      heatDelta: 0,
      flagsSet: ["mission_ghost_intake_completed"]
    },
    worldReactions: {
      successMessage: "Mission Ghost Intake terminee.",
      hopeMessage: "Bien. Tu suis le protocole. Maintenant, on passe au relais."
    }
  },
  open_relay: {
    id: "open_relay",
    title: "Open Relay",
    briefing:
      "Scanne relay-d7-node, trouve l'entree utile, connecte-toi, et exfiltre le token de preuve.",
    prerequisites: ["mission_ghost_intake_completed"],
    steps: [
      {
        id: "or_scan_target",
        objective: "Lancer nmap relay-d7-node",
        validator: { kind: "command_seen", value: "nmap relay-d7-node" },
        hints: {
          level1: "Commence par cartographier la cible.",
          level2: "Utilise nmap relay-d7-node.",
          level3: "nmap relay-d7-node"
        }
      },
      {
        id: "or_pick_service",
        objective: "Selectionner le service SSH",
        validator: { kind: "multi_source_confirmed", value: "service:ssh" },
        hints: {
          level1: "Choisis le service shell distant.",
          level2: "Le bon choix est SSH.",
          level3: "service ssh"
        }
      },
      {
        id: "or_ssh_login",
        objective: "Etablir la session SSH",
        validator: { kind: "command_seen", value: "ssh operator@relay-d7-node" },
        hints: {
          level1: "Connecte-toi via SSH.",
          level2: "Utilisateur: operator.",
          level3: "ssh operator@relay-d7-node"
        }
      },
      {
        id: "or_find_token",
        objective: "Lire /logs/proof.token",
        validator: { kind: "file_read", value: "/logs/proof.token" },
        hints: {
          level1: "Regarde dans logs.",
          level2: "Le fichier s'appelle proof.token.",
          level3: "cat /logs/proof.token"
        }
      },
      {
        id: "or_exfil_token",
        objective: "Soumettre TOKEN_RELAY_D7_02",
        validator: { kind: "token_submitted", value: "TOKEN_RELAY_D7_02" },
        hints: {
          level1: "Exfiltre le token exact.",
          level2: "Commande submit token.",
          level3: "submit TOKEN_RELAY_D7_02"
        }
      }
    ],
    rewards: {
      credits: 250,
      heatDelta: 10,
      flagsSet: ["mission_open_relay_completed"]
    },
    worldReactions: {
      successMessage: "Mission Open Relay terminee.",
      hopeMessage: "Propre, mais tu viens d'allumer un radar. Heat +10%."
    }
  },
  identity_null: {
    id: "identity_null",
    title: "Identity Null",
    briefing:
      "Efface une identite compromise avant sa replication. Exfiltre la preuve puis supprime la bonne entree.",
    prerequisites: ["mission_open_relay_completed"],
    steps: [
      {
        id: "in_collect_sources",
        objective: "Lire au moins /registry/live/index.log et /logs/audit/changes.log",
        validator: {
          kind: "multi_source_confirmed",
          value: "sources:registry+audit"
        },
        hints: {
          level1: "Recoupe au moins deux sources.",
          level2: "Registre + audit, pas seulement un fichier.",
          level3: "cat /registry/live/index.log puis cat /logs/audit/changes.log"
        }
      },
      {
        id: "in_identify_true_target",
        objective: "Identifier la vraie cible",
        validator: { kind: "multi_source_confirmed", value: "target:identity_773" },
        hints: {
          level1: "Leurres presents. Verifie la coherence.",
          level2: "admin_fake contredit les logs.",
          level3: "target identity_773"
        }
      },
      {
        id: "in_exfil_proof",
        objective: "Soumettre PROOF_ID_773",
        validator: { kind: "token_submitted", value: "PROOF_ID_773" },
        hints: {
          level1: "Exfiltre la preuve avant suppression.",
          level2: "Le fichier est identity_773.proof.",
          level3: "submit PROOF_ID_773"
        }
      },
      {
        id: "in_delete_record",
        objective: "Supprimer uniquement /registry/live/identity_773.record",
        validator: {
          kind: "file_deleted_exact",
          value: "/registry/live/identity_773.record"
        },
        hints: {
          level1: "Action irreversible. Verifie le chemin.",
          level2: "Ne touche aucun autre record.",
          level3: "rm /registry/live/identity_773.record"
        }
      },
      {
        id: "in_exit_clean",
        objective: "Valider la sortie propre",
        validator: {
          kind: "multi_source_confirmed",
          value: "identity_null:complete"
        },
        hints: {
          level1: "Verifie preuve + suppression.",
          level2: "La sequence doit etre complete.",
          level3: "mission complete"
        }
      }
    ],
    rewards: {
      credits: 400,
      heatDelta: 15,
      flagsSet: ["mission_identity_null_completed", "act1_completed"]
    },
    worldReactions: {
      successMessage: "Mission Identity Null terminee.",
      hopeMessage: "Tu viens de franchir une ligne. Acte 1 termine."
    }
  }
};

const DEFAULT_RUNTIME_STATE: MissionRuntimeState = {
  activeMissionId: null,
  stepIndex: 0,
  hintLevel: 0,
  flags: [],
  evidence: []
};

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function loadMissionRuntimeState(): MissionRuntimeState {
  if (typeof window === "undefined") {
    return DEFAULT_RUNTIME_STATE;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return DEFAULT_RUNTIME_STATE;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<MissionRuntimeState>;
    return {
      activeMissionId:
        parsed.activeMissionId === "ghost_intake" ||
        parsed.activeMissionId === "open_relay" ||
        parsed.activeMissionId === "identity_null"
          ? parsed.activeMissionId
          : null,
      stepIndex: Number.isFinite(parsed.stepIndex) ? Math.max(0, Number(parsed.stepIndex)) : 0,
      hintLevel:
        parsed.hintLevel === 0 || parsed.hintLevel === 1 || parsed.hintLevel === 2 || parsed.hintLevel === 3
          ? parsed.hintLevel
          : 0,
      flags: Array.isArray(parsed.flags) ? parsed.flags : [],
      evidence: Array.isArray(parsed.evidence) ? parsed.evidence : []
    };
  } catch {
    return DEFAULT_RUNTIME_STATE;
  }
}

export function saveMissionRuntimeState(state: MissionRuntimeState): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function listMissionCatalog(runtime: MissionRuntimeState): string {
  const lines: string[] = [];
  const order: MissionId[] = ["ghost_intake", "open_relay", "identity_null"];

  for (const missionId of order) {
    const def = MISSION_DEFINITIONS[missionId];
    const isCompleted = def.rewards.flagsSet.some((flag) => runtime.flags.includes(flag));
    const prerequisitesOk = def.prerequisites.every((flag) =>
      runtime.flags.includes(flag) || academyFlagCompleted(flag)
    );
    const status = isCompleted ? "COMPLETED" : prerequisitesOk ? "AVAILABLE" : "LOCKED";
    lines.push(`${def.id.padEnd(14)} ${status.padEnd(10)} :: ${def.title}`);
  }

  return lines.join("\n");
}

export function getMissionStatusText(runtime: MissionRuntimeState): string {
  if (!runtime.activeMissionId) {
    return "Aucune mission active. Utilise: mission list puis mission start <id>";
  }

  const def = MISSION_DEFINITIONS[runtime.activeMissionId];
  const step = def.steps[runtime.stepIndex];
  if (!step) {
    return `Mission active: ${def.title}. Etapes terminees.`;
  }

  return [
    `Mission: ${def.title}`,
    `Etape ${runtime.stepIndex + 1}/${def.steps.length}: ${step.objective}`,
    `Hint level: ${runtime.hintLevel}`
  ].join("\n");
}

export function startMission(runtime: MissionRuntimeState, missionId: MissionId): { ok: boolean; message: string; nextState: MissionRuntimeState } {
  const def = MISSION_DEFINITIONS[missionId];
  const missing = def.prerequisites.filter(
    (flag) => !runtime.flags.includes(flag) && !academyFlagCompleted(flag)
  );
  if (missing.length > 0) {
    return {
      ok: false,
      message: `Mission verrouillee. Prerequis manquants: ${missing.join(", ")}`,
      nextState: runtime
    };
  }

  const nextState: MissionRuntimeState = {
    ...runtime,
    activeMissionId: missionId,
    stepIndex: 0,
    hintLevel: 0,
    evidence: []
  };
  saveMissionRuntimeState(nextState);
  return {
    ok: true,
    message: `MISSION STARTED :: ${def.title}\n${def.briefing}\n\nObjectif: ${def.steps[0].objective}`,
    nextState
  };
}

function applyMissionRewards(runtime: MissionRuntimeState, mission: MissionDefinition): MissionRuntimeState {
  const profile = loadAvatarProfile();
  const updatedProfile = {
    ...profile,
    credits: profile.credits + mission.rewards.credits,
    heat: Math.min(100, Math.max(0, profile.heat + mission.rewards.heatDelta))
  };
  saveAvatarProfile(updatedProfile);

  const nextState: MissionRuntimeState = {
    ...runtime,
    activeMissionId: null,
    stepIndex: 0,
    hintLevel: 0,
    evidence: [],
    flags: uniqueStrings([...runtime.flags, ...mission.rewards.flagsSet])
  };
  saveMissionRuntimeState(nextState);
  return nextState;
}

function validatorMatches(step: MissionStep, event: MissionEvent, runtime: MissionRuntimeState): boolean {
  if (step.validator.kind !== event.type) {
    return false;
  }

  if (step.validator.kind === "command_seen") {
    if (step.validator.value.includes("|")) {
      return step.validator.value.split("|").includes(event.value);
    }
    return event.value === step.validator.value;
  }

  if (step.validator.kind === "multi_source_confirmed") {
    if (step.validator.value === "sources:registry+audit") {
      const hasRegistry = runtime.evidence.includes("src:registry");
      const hasAudit = runtime.evidence.includes("src:audit");
      return hasRegistry && hasAudit;
    }
    return event.value === step.validator.value;
  }

  return event.value === step.validator.value;
}

export function processMissionEvent(runtime: MissionRuntimeState, event: MissionEvent): { nextState: MissionRuntimeState; result: MissionProgressResult } {
  if (!runtime.activeMissionId) {
    return {
      nextState: runtime,
      result: { stepAdvanced: false, missionCompleted: false, missionFailed: false }
    };
  }

  let workingState = runtime;

  // Track evidence for multi-source missions.
  if (event.type === "file_read") {
    if (event.value === "/registry/live/index.log") {
      workingState = {
        ...workingState,
        evidence: uniqueStrings([...workingState.evidence, "src:registry"])
      };
    }
    if (event.value === "/logs/audit/changes.log") {
      workingState = {
        ...workingState,
        evidence: uniqueStrings([...workingState.evidence, "src:audit"])
      };
    }
  }

  const activeMissionId = workingState.activeMissionId;
  if (!activeMissionId) {
    return {
      nextState: workingState,
      result: { stepAdvanced: false, missionCompleted: false, missionFailed: false }
    };
  }

  const mission = MISSION_DEFINITIONS[activeMissionId];
  const step = mission.steps[workingState.stepIndex];
  if (!step) {
    return {
      nextState: workingState,
      result: { stepAdvanced: false, missionCompleted: false, missionFailed: false }
    };
  }

  // Fail condition for identity_null wrong delete.
  if (
    mission.id === "identity_null" &&
    event.type === "file_deleted_exact" &&
    event.value !== "/registry/live/identity_773.record"
  ) {
    const profile = loadAvatarProfile();
    saveAvatarProfile({ ...profile, heat: Math.min(100, profile.heat + 20) });

    const failedState: MissionRuntimeState = {
      ...workingState,
      activeMissionId: null,
      stepIndex: 0,
      hintLevel: 0,
      evidence: []
    };
    saveMissionRuntimeState(failedState);

    return {
      nextState: failedState,
      result: {
        stepAdvanced: false,
        missionCompleted: false,
        missionFailed: true,
        message: "ECHEC MISSION: mauvais fichier supprime. Heat +20%."
      }
    };
  }

  if (!validatorMatches(step, event, workingState)) {
    return {
      nextState: workingState,
      result: { stepAdvanced: false, missionCompleted: false, missionFailed: false }
    };
  }

  const nextStepIndex = workingState.stepIndex + 1;
  if (nextStepIndex >= mission.steps.length) {
    const completedState = applyMissionRewards(workingState, mission);
    return {
      nextState: completedState,
      result: {
        stepAdvanced: true,
        missionCompleted: true,
        missionFailed: false,
        message: `${mission.worldReactions.successMessage} Rewards: +${mission.rewards.credits} cr, Heat ${mission.rewards.heatDelta >= 0 ? "+" : ""}${mission.rewards.heatDelta}%`,
        hopeMessage: mission.worldReactions.hopeMessage
      }
    };
  }

  const nextState: MissionRuntimeState = {
    ...workingState,
    stepIndex: nextStepIndex
  };
  saveMissionRuntimeState(nextState);

  const nextStep = mission.steps[nextStepIndex];
  return {
    nextState,
    result: {
      stepAdvanced: true,
      missionCompleted: false,
      missionFailed: false,
      message: `Etape validee. Prochaine etape (${nextStepIndex + 1}/${mission.steps.length}): ${nextStep.objective}`
    }
  };
}

export function missionHint(runtime: MissionRuntimeState): { text: string; nextState: MissionRuntimeState } {
  if (!runtime.activeMissionId) {
    return { text: "Aucune mission active.", nextState: runtime };
  }

  const mission = MISSION_DEFINITIONS[runtime.activeMissionId];
  const step = mission.steps[runtime.stepIndex];
  const nextHintLevel = Math.min(3, runtime.hintLevel + 1) as 0 | 1 | 2 | 3;

  const text =
    nextHintLevel === 1
      ? step.hints.level1
      : nextHintLevel === 2
      ? step.hints.level2
      : step.hints.level3;

  const nextState: MissionRuntimeState = {
    ...runtime,
    hintLevel: nextHintLevel
  };
  saveMissionRuntimeState(nextState);
  return { text: `HINT L${nextHintLevel}: ${text}`, nextState };
}

export function currentMissionFiles(runtime: MissionRuntimeState): Record<string, string> {
  if (runtime.activeMissionId === "ghost_intake") {
    return {
      "/home/operator/ops/intake/notes.txt": [
        "INTAKE PROTOCOL :: D7",
        "Validation code: FLAG_GHOST_INTAKE_A1",
        "Ne laisse aucune trace inutile."
      ].join("\n")
    };
  }

  if (runtime.activeMissionId === "open_relay") {
    return {
      "/logs/proof.token": "TOKEN_RELAY_D7_02"
    };
  }

  if (runtime.activeMissionId === "identity_null") {
    return {
      "/registry/live/index.log": "entry=identity_773 status=staged_replication",
      "/logs/audit/changes.log": "audit:: identity_773 flagged_by_admin_fake=false",
      "/registry/live/admin_fake.note": "target=identity_771",
      "/registry/live/identity_773.proof": "PROOF_ID_773",
      "/registry/live/identity_773.record": "hash=0x773 status=active"
    };
  }

  return {};
}

export function isMissionFilePath(path: string): boolean {
  return (
    path.startsWith("/home/operator/ops/intake") ||
    path.startsWith("/logs") ||
    path.startsWith("/registry")
  );
}
