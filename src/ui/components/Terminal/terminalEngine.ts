import { getAvatarDisplayName, loadAvatarProfile, saveAvatarProfile } from "../../../game/core/avatarProfile";
import {
  loadAcademyBasicsState,
  markNetworkingFundamentalsCompleted,
  markOsKernelBasicsCompleted,
  markSoftwareModuleCompleted,
  markDefenseModuleCompleted,
} from "../../../game/core/academyBasics";
import {
  currentMissionFiles,
  getMissionStatusText,
  isMissionFilePath,
  listMissionCatalog,
  loadMissionRuntimeState,
  missionHint,
  processMissionEvent,
  startMission,
  type MissionEvent
} from "../../../game/core/missionEngine";

export type TerminalState = {
  cwd: string;
  connectedHost: string | null;
};

export type TerminalReply = {
  from: string;
  text: string;
  nextState?: Partial<TerminalState>;
  hopeMessage?: string;
  systemCrash?: boolean;
};

const localFsTree: Record<string, string[]> = {
  "/": ["home", "root", "etc", "srv", "var"],
  "/home": ["operator", "hope"],
  "/home/operator": ["notes.txt", "mission.txt", "tools", "OPERATIONS_H2S.txt", "ops"],
  "/home/operator/tools": ["readme.md"],
  "/home/operator/ops": ["intake"],
  "/home/operator/ops/intake": ["notes.txt"],
  "/root": ["OS_Basics.txt"],
  "/etc": ["network.conf"],
  "/srv": ["h2s_gateway.service"],
  "/var": ["log"],
  "/var/log": ["auth.log"]
};

const localFileContent: Record<string, string> = {
  "/home/operator/OPERATIONS_H2S.txt": [
    "=== FICHIER H2S :: OPERATIONS_H2S.txt ===",
    "EXPEDITEUR: H0pe [canal chiffre]",
    "",
    "Tu n'es plus dans le registre. C'est une liberation.",
    "",
    "// SENTINELLES (Enforcers numeriques)",
    "Les Sentinelles sont des IA de surveillance deployees par le Gouvernement Unique",
    "sur le reseau de District-7. Elles detectent tout operateur dont le signal de",
    "trace depasse le seuil critique (100%) sur un noeud SSH actif.",
    "Statut: ACTIF dans les secteurs 7-B, 7-C et 7-F.",
    "",
    "// PACKET OVERFLOW",
    "Inonde le pare-feu ennemi avec des paquets corrompus pour reduire ses HP systeme.",
    "Efficacite amplifiee par ton niveau de hack. Ideal en ouverture de combat.",
    "",
    "// STRATEGIE DE COMBAT",
    "Tour 1 : Encrypted Proxy (mitigation des degats entrants).",
    "Tour 2 : Backdoor Exploit (chance de debuff ou crit).",
    "Tour 3+ : Packet Overflow jusqu'a neutralisation.",
    "",
    "-- H0pe [H2S-NET :: anonyme]"
  ].join("\n"),
  "/home/operator/notes.txt": "Ne jamais reutiliser un mot de passe en mission.",
  "/home/operator/mission.txt": "Mission #1: scanner node.h2s.local puis etablir un acces ssh.",
  "/home/operator/tools/readme.md": "Kali-Core toolset: nmap, ssh, cat, ls, cd.",
  "/root/OS_Basics.txt": [
    "=== OS BASICS // KERNEL ORIENTATION ===",
    "Le kernel est le coeur de l'OS: il arbitre CPU, memoire et I/O.",
    "/      : racine du systeme Linux.",
    "/home  : dossiers des utilisateurs.",
    "/root  : espace du super-utilisateur.",
    "Quand tu comprends l'arborescence, tu comprends le terrain."
  ].join("\n"),
  "/etc/network.conf": "ALLOW_INTERNAL_SCAN=true\\nTRUST_ZONE=H2S",
  "/srv/h2s_gateway.service": "service_name=h2s_gateway\\nport=2222",
  "/var/log/auth.log": "Apr 17 20:14:11 sshd[1138]: Accepted password for guest"
};

const remoteHostIp = "10.0.4.2";

const remoteFsTree: Record<string, string[]> = {
  "/": ["archives", "system", "logs", "registry"],
  "/archives": ["debts"],
  "/archives/debts": ["citizen_data.csv"],
  "/system": ["banner.txt", "identity_corrupted.db"],
  "/logs": ["proof.token", "audit"],
  "/logs/audit": ["changes.log"],
  "/registry": ["live"],
  "/registry/live": ["index.log", "admin_fake.note", "identity_773.proof", "identity_773.record"]
};

const remoteFileContent: Record<string, string> = {
  "/archives/debts/citizen_data.csv": "citizen_id,name,debt_level\\nA-4401,Nyx Arlen,CRITICAL\\nA-4402,Milo Vance,HIGH",
  "/system/banner.txt": "District 7 Gateway - Authorized Operators Only",
  "/system/identity_corrupted.db": "identity_hash=0x0000DEAD\\nstatus=CORRUPTED\\nowner_record=REDACTED\\naction=PURGE_REQUIRED"
};

const runtimeDeletedFiles = new Set<string>();

function normalizePath(base: string, value: string): string {
  if (!value || value === ".") {
    return base;
  }

  const raw = value.startsWith("/") ? value : `${base}/${value}`;
  const parts = raw.split("/");
  const normalized: string[] = [];

  for (const part of parts) {
    if (!part || part === ".") {
      continue;
    }
    if (part === "..") {
      normalized.pop();
      continue;
    }
    normalized.push(part);
  }

  return `/${normalized.join("/")}` || "/";
}

function buildMissionTree(files: Record<string, string>): Record<string, string[]> {
  const tree: Record<string, string[]> = {};

  const ensureDir = (dir: string): void => {
    if (!tree[dir]) {
      tree[dir] = [];
    }
  };

  for (const fullPath of Object.keys(files)) {
    const parts = fullPath.split("/").filter(Boolean);
    if (parts.length === 0) {
      continue;
    }

    let current = "/";
    ensureDir(current);

    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      const isLast = i === parts.length - 1;
      const nextPath = current === "/" ? `/${part}` : `${current}/${part}`;

      if (!tree[current].includes(part)) {
        tree[current].push(part);
      }

      if (!isLast) {
        ensureDir(nextPath);
        current = nextPath;
      }
    }
  }

  return tree;
}

function mergeTrees(baseTree: Record<string, string[]>, missionTree: Record<string, string[]>): Record<string, string[]> {
  const merged: Record<string, string[]> = { ...baseTree };

  for (const [path, entries] of Object.entries(missionTree)) {
    const current = merged[path] ?? [];
    merged[path] = Array.from(new Set([...current, ...entries]));
  }

  return merged;
}

function activeFs(state: TerminalState): {
  tree: Record<string, string[]>;
  files: Record<string, string>;
  remote: boolean;
} {
  const missionFiles = currentMissionFiles(loadMissionRuntimeState());
  const missionTree = buildMissionTree(missionFiles);

  if (state.connectedHost === remoteHostIp) {
    return {
      tree: mergeTrees(remoteFsTree, missionTree),
      files: { ...remoteFileContent, ...missionFiles },
      remote: true
    };
  }

  return {
    tree: mergeTrees(localFsTree, missionTree),
    files: { ...localFileContent, ...missionFiles },
    remote: false
  };
}

function fileExists(path: string, files: Record<string, string>): boolean {
  return files[path] !== undefined && !runtimeDeletedFiles.has(path);
}

function rewardLegacyMissionIfNeeded(): boolean {
  const profile = loadAvatarProfile();
  if (profile.mission.ghostInTheMachineCompleted) {
    return false;
  }

  saveAvatarProfile({
    ...profile,
    credits: profile.credits + 500,
    mission: {
      ...profile.mission,
      mission01Completed: true,
      ghostInTheMachineCompleted: true,
      debtsPurged: true,
      identityCorruptedDeleted: true
    },
    unlocks: {
      ...profile.unlocks,
      neonDriftJacketUnlocked: true
    }
  });
  return true;
}

function isFile(path: string): boolean {
  const profile = loadAvatarProfile();
  const missionFiles = currentMissionFiles(loadMissionRuntimeState());
  if ((profile.mission.debtsPurged || profile.mission.ghostInTheMachineCompleted) && path === "/archives/debts/citizen_data.csv") {
    return false;
  }
  if (profile.mission.identityCorruptedDeleted && path === "/system/identity_corrupted.db") {
    return false;
  }
  return localFileContent[path] !== undefined || remoteFileContent[path] !== undefined || missionFiles[path] !== undefined;
}

function isDirectory(path: string): boolean {
  const missionTree = buildMissionTree(currentMissionFiles(loadMissionRuntimeState()));
  return localFsTree[path] !== undefined || remoteFsTree[path] !== undefined || missionTree[path] !== undefined;
}

export function resolvePath(base: string, value: string): string {
  return normalizePath(base, value);
}

export function getDirectoryEntries(path: string): string[] {
  const missionTree = buildMissionTree(currentMissionFiles(loadMissionRuntimeState()));
  const entries = localFsTree[path] ?? remoteFsTree[path] ?? missionTree[path] ?? [];
  return entries.filter((entry) => {
    const absolutePath = normalizePath(path, entry);
    return !runtimeDeletedFiles.has(absolutePath);
  });
}

export function pathType(path: string): "dir" | "file" | "missing" {
  if (isDirectory(path)) {
    return "dir";
  }
  if (isFile(path)) {
    return "file";
  }
  return "missing";
}

export function readVirtualFile(path: string): string | null {
  if (runtimeDeletedFiles.has(path)) {
    return null;
  }
  const missionFiles = currentMissionFiles(loadMissionRuntimeState());
  return localFileContent[path] ?? remoteFileContent[path] ?? missionFiles[path] ?? null;
}

function mapCommandToEvent(trimmed: string, cmd: string): MissionEvent | null {
  if (cmd === "pwd") return { type: "command_seen", value: "pwd" };
  if (cmd === "ls") return { type: "command_seen", value: "ls" };
  if (cmd === "nmap") return { type: "command_seen", value: trimmed };
  if (cmd === "ssh") return { type: "command_seen", value: trimmed };
  return null;
}

// ─── Pipe filter helper ──────────────────────────────────────────────────────

function runCommandWithStdin(command: string, stdin: string): string {
  const parts = command.trim().split(/\s+/);
  const cmd = parts[0] ?? "";
  const rawArgs = parts.slice(1);

  if (cmd === "grep") {
    const flags: string[] = [];
    const positional: string[] = [];
    for (const a of rawArgs) {
      if (a.startsWith("-")) flags.push(...a.slice(1).split(""));
      else positional.push(a.replace(/^["']|["']$/g, ""));
    }
    const pattern = positional[0] ?? "";
    if (!pattern) return "grep: motif manquant";
    const re = new RegExp(pattern, flags.includes("i") ? "i" : "");
    const invert = flags.includes("v");
    const lines = stdin.split("\n").filter((l) => (invert ? !re.test(l) : re.test(l)));
    return lines.join("\n") || "(aucun résultat)";
  }

  if (cmd === "wc") {
    const flag = rawArgs[0] ?? "";
    if (flag === "-l") return String(stdin.split("\n").filter(Boolean).length);
    if (flag === "-w") return String(stdin.trim().split(/\s+/).filter(Boolean).length);
    const lc = stdin.split("\n").filter(Boolean).length;
    const wc = stdin.trim().split(/\s+/).filter(Boolean).length;
    return `${lc}\t${wc}\t${stdin.length}`;
  }

  if (cmd === "sort") {
    const lines = stdin.split("\n").filter(Boolean).sort();
    if (rawArgs.includes("-r")) lines.reverse();
    return lines.join("\n");
  }

  if (cmd === "head") {
    const n = parseInt(rawArgs[0]?.replace("-", "") ?? "10", 10);
    return stdin.split("\n").slice(0, n).join("\n");
  }

  if (cmd === "tail") {
    const n = parseInt(rawArgs[0]?.replace("-", "") ?? "10", 10);
    return stdin.split("\n").slice(-n).join("\n");
  }

  if (cmd === "uniq") {
    const lines = stdin.split("\n");
    const unique = lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
    return unique.join("\n");
  }

  return `${cmd}: commande de pipeline inconnue`;
}

export function runTerminalCommand(command: string, state: TerminalState): TerminalReply {
  const trimmedFull = command.trim();

  // ── Pipe handling ────────────────────────────────────────────────
  if (trimmedFull.includes("|")) {
    const stages = trimmedFull.split("|").map((s) => s.trim()).filter(Boolean);
    const firstReply = runTerminalCommand(stages[0], state);
    if (!firstReply.text || firstReply.text === "__CLEAR__") return firstReply;
    let output = firstReply.text;
    for (let i = 1; i < stages.length; i++) {
      output = runCommandWithStdin(stages[i], output);
    }
    return { ...firstReply, text: output };
  }

  const profile = loadAvatarProfile();
  const academyState = loadAcademyBasicsState();
  if (profile.mission.debtsPurged || profile.mission.ghostInTheMachineCompleted) {
    runtimeDeletedFiles.add("/archives/debts/citizen_data.csv");
  }
  if (profile.mission.identityCorruptedDeleted) {
    runtimeDeletedFiles.add("/system/identity_corrupted.db");
  }

  let missionRuntime = loadMissionRuntimeState();
  const advanceMission = (event: MissionEvent): { text?: string; hopeMessage?: string } => {
    const { nextState, result } = processMissionEvent(missionRuntime, event);
    missionRuntime = nextState;

    if (!result.stepAdvanced && !result.missionCompleted && !result.missionFailed) {
      return {};
    }


    return {
      text: result.message,
      hopeMessage: result.hopeMessage
    };
  };

  const trimmed = trimmedFull;

  if (!trimmed) {
    return { from: "system", text: "" };
  }

  const [cmd, ...args] = trimmed.split(/\s+/);

  if (cmd === "mission") {
    const sub = (args[0] ?? "status").toLowerCase();

    if (sub === "list") {
      return { from: "mission", text: listMissionCatalog(missionRuntime) };
    }

    if (sub === "status") {
      return { from: "mission", text: getMissionStatusText(missionRuntime) };
    }

    if (sub === "hint") {
      const hint = missionHint(missionRuntime);
      return { from: "H0pe", text: hint.text };
    }

    if (sub === "start") {
      const missionId = args[1] as "ghost_intake" | "open_relay" | "identity_null" | undefined;
      if (!missionId) {
        return { from: "mission", text: "Usage: mission start <ghost_intake|open_relay|identity_null>" };
      }
      if (missionId !== "ghost_intake" && missionId !== "open_relay" && missionId !== "identity_null") {
        return { from: "mission", text: `Mission inconnue: ${missionId}` };
      }

      const started = startMission(missionRuntime, missionId);
      missionRuntime = started.nextState;
      return { from: "mission", text: started.message };
    }

    if (sub === "complete") {
      const missionSignal = advanceMission({ type: "multi_source_confirmed", value: "identity_null:complete" });
      return {
        from: "mission",
        text: missionSignal.text ?? "Aucune etape completee.",
        hopeMessage: missionSignal.hopeMessage
      };
    }

    return {
      from: "mission",
      text: "Sous-commandes: mission list | mission status | mission start <id> | mission hint | mission complete"
    };
  }

  if (cmd === "submit") {
    const token = args[0];
    if (!token) {
      return { from: "mission", text: "Usage: submit <TOKEN|FLAG>" };
    }

    const missionSignal = advanceMission({ type: "token_submitted", value: token });
    return {
      from: "mission",
      text: missionSignal.text ?? "Token recu, mais aucun objectif valide par cette valeur.",
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "service") {
    const value = (args[0] ?? "").toLowerCase();
    if (!value) {
      return { from: "mission", text: "Usage: service <ssh|http|...>" };
    }

    const missionSignal = advanceMission({ type: "multi_source_confirmed", value: `service:${value}` });
    return {
      from: "mission",
      text: missionSignal.text ?? `Service ${value.toUpperCase()} selectionne.`
    };
  }

  if (cmd === "target") {
    const value = args[0];
    if (!value) {
      return { from: "mission", text: "Usage: target <identity_773>" };
    }

    const missionSignal = advanceMission({ type: "multi_source_confirmed", value: `target:${value}` });
    return {
      from: "mission",
      text: missionSignal.text ?? `Cible marquee: ${value}`
    };
  }

  if (cmd === "grep") {
    // Standalone grep (without pipe): grep <pattern> [file]
    const flags: string[] = [];
    const positional: string[] = [];
    for (const a of args) {
      if (a.startsWith("-")) flags.push(...a.slice(1).split(""));
      else positional.push(a.replace(/^["']|["']$/g, ""));
    }
    const pattern = positional[0] ?? "";
    const filePath = positional[1];
    if (!pattern) {
      return { from: "system", text: "grep: syntaxe attendue: grep [-iv] <motif> [fichier]" };
    }
    if (!filePath) {
      return { from: "system", text: "grep: aucun fichier spécifié (utilise un pipe: cmd | grep motif)" };
    }
    const fs = activeFs(state);
    const target = normalizePath(state.cwd, filePath);
    const content = fileExists(target, fs.files) ? fs.files[target] : undefined;
    if (!content) {
      return { from: "system", text: `grep: ${filePath}: Fichier introuvable` };
    }
    const re = new RegExp(pattern, flags.includes("i") ? "i" : "");
    const invert = flags.includes("v");
    const lines = content.split("\n").filter((l) => (invert ? !re.test(l) : re.test(l)));
    const resultText = lines.join("\n") || "(aucun résultat)";

    // Defense module validation: grep -i "accepted" /var/log/auth.log
    if (!academyState.defenseModuleCompleted &&
        flags.includes("i") &&
        /accept/i.test(pattern) &&
        target === "/var/log/auth.log") {
      markDefenseModuleCompleted();
      return {
        from: "grep",
        text: resultText + "\n\n[NEURAL-SYNC] Secteur-04 validé: Contre-Surveillance complète.",
        hopeMessage: "Tu lis leurs logs. Maintenant tu sais qui entre et qui sort. C'est du contre-renseignement."
      };
    }

    return { from: "grep", text: resultText };
  }

  if (cmd === "help") {
    return {
      from: "system",
      text: "Commandes: ls [-la], cd, cat, rm, ping, nmap, ssh, grep, sudo, pwd, clear, whoami, exit, mission, submit, service, target, help\nPipes: cmd | grep motif | wc -l | sort | head | tail"
    };
  }

  if (cmd === "clear") {
    return { from: "system", text: "__CLEAR__" };
  }

  if (cmd === "whoami") {
    return { from: "system", text: getAvatarDisplayName(profile) };
  }

  if (cmd === "pwd") {
    const missionSignal = advanceMission({ type: "command_seen", value: "pwd" });
    return {
      from: "system",
      text: missionSignal.text ? `${state.cwd}\n${missionSignal.text}` : state.cwd,
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "ls") {
    // Parse flags and path arguments
    const lsFlags: string[] = [];
    const lsPathArgs: string[] = [];
    for (const a of args) {
      if (a.startsWith("-")) lsFlags.push(...a.slice(1).split(""));
      else lsPathArgs.push(a);
    }
    const showLong = lsFlags.includes("l");
    const showAll  = lsFlags.includes("a");

    const fs = activeFs(state);
    const target = normalizePath(state.cwd, lsPathArgs[0] ?? ".");
    const entries = fs.tree[target];
    if (!entries) {
      return { from: "system", text: `ls: impossible d'acceder a ${target}: Aucun fichier ou dossier` };
    }

    const visible = entries.filter((entry) => {
      const absolutePath = normalizePath(target, entry);
      if (runtimeDeletedFiles.has(absolutePath)) return false;
      if (!showAll && entry.startsWith(".")) return false;
      return true;
    });

    let listText: string;
    if (showLong) {
      const lines = visible.map((entry) => {
        const absPath = normalizePath(target, entry);
        const isDir = isDirectory(absPath);
        const type  = isDir ? "d" : "-";
        const perm  = isDir ? "rwxr-xr-x" : "rw-r--r--";
        const size  = isDir ? " 4096" : "  256";
        return `${type}${perm}  1  operator  operator  ${size}  Apr 24  ${entry}`;
      });
      listText = lines.join("\n");
    } else {
      listText = visible.join("  ");
    }

    const missionSignal = advanceMission({ type: "command_seen", value: "ls" });
    return {
      from: "system",
      text: missionSignal.text ? `${listText}\n\n${missionSignal.text}` : listText,
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "cd") {
    const fs = activeFs(state);
    const target = normalizePath(state.cwd, args[0] ?? "/");
    if (!fs.tree[target]) {
      return { from: "system", text: `cd: ${target}: Aucun dossier` };
    }

    const missionSignal = advanceMission({ type: "path_reached", value: target });
    return {
      from: "system",
      text: missionSignal.text ? `Repertoire courant: ${target}\n\n${missionSignal.text}` : `Repertoire courant: ${target}`,
      nextState: { cwd: target },
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "cat") {
    const fs = activeFs(state);
    if (!args[0]) {
      return { from: "system", text: "cat: syntaxe attendue: cat <fichier>" };
    }

    const target = normalizePath(state.cwd, args[0]);
    const content = fileExists(target, fs.files) ? fs.files[target] : undefined;
    if (!content) {
      return { from: "system", text: `cat: ${target}: Fichier introuvable` };
    }

    const missionSignal = advanceMission({ type: "file_read", value: target });
    let academyMessage = "";
    if (target === "/root/OS_Basics.txt" && !academyState.osKernelBasicsCompleted) {
      markOsKernelBasicsCompleted();
      academyMessage = "\n\n[ACADEMY] Module valide: Kernel & Linux Tree complete.";
    }
    return {
      from: "system",
      text:
        missionSignal.text
          ? `${content}\n\n${missionSignal.text}${academyMessage}`
          : `${content}${academyMessage}`,
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "ping") {
    const targetIp = args[0];
    if (!targetIp) {
      return { from: "system", text: "ping: syntaxe attendue: ping <ipv4>" };
    }

    const missionSignal = advanceMission({ type: "command_seen", value: trimmed });
    if (targetIp === academyState.targetIp) {
      const alreadyDone = academyState.networkingFundamentalsCompleted;
      if (!alreadyDone) {
        markNetworkingFundamentalsCompleted();
      }

      return {
        from: "ping",
        text: [
          `PING ${targetIp} (32 bytes):`,
          `Reply from ${targetIp}: bytes=32 time=17ms TTL=63`,
          `Reply from ${targetIp}: bytes=32 time=16ms TTL=63`,
          `Reply from ${targetIp}: bytes=32 time=18ms TTL=63`,
          "Ping statistics: 3 packets transmitted, 3 received, 0% packet loss",
          alreadyDone
            ? "[ACADEMY] Networking Fundamentals deja valide."
            : "[ACADEMY] Module valide: Networking Fundamentals complete.",
          missionSignal.text ? `\n${missionSignal.text}` : ""
        ].join("\n")
      };
    }

    return {
      from: "ping",
      text: [
        `PING ${targetIp}:`,
        "Request timed out.",
        "Request timed out.",
        "Request timed out.",
        "Hint: vise l'IP cible du schema H2S-Academy."
      ].join("\n")
    };
  }

  if (cmd === "rm") {
    const fs = activeFs(state);
    if (!args[0]) {
      return { from: "system", text: "rm: syntaxe attendue: rm <fichier>" };
    }

    const target = normalizePath(state.cwd, args[0]);
    if (!fileExists(target, fs.files)) {
      return { from: "system", text: `rm: impossible de supprimer ${target}: introuvable` };
    }

    if (isMissionFilePath(target)) {
      const missionSignal = advanceMission({ type: "file_deleted_exact", value: target });
      if (missionSignal.text?.startsWith("ECHEC MISSION")) {
        return {
          from: "mission",
          text: missionSignal.text,
          hopeMessage: "Tu as supprime la mauvaise cible. Relance la mission et vise juste."
        };
      }
    }

    if (target === "/system/identity_corrupted.db" && state.connectedHost === remoteHostIp) {
      if (!profile.mission.debtsPurged) {
        return {
          from: "system",
          text: "rm: purge incomplete. Supprime d'abord /archives/debts/citizen_data.csv.",
          hopeMessage: "Efface tes dettes d'abord. Ensuite seulement tu t'effaces toi-meme."
        };
      }

      runtimeDeletedFiles.add(target);
      const missionRewardGranted = rewardLegacyMissionIfNeeded();

      return {
        from: "system",
        text: missionRewardGranted
          ? "identity_corrupted.db purgee. Integrite du noyau compromise..."
          : "identity_corrupted.db deja purgee.",
        hopeMessage: missionRewardGranted
          ? "Plus de dettes. Plus d'identite. Tu disparais du systeme."
          : undefined,
        systemCrash: true
      };
    }

    if (target === "/archives/debts/citizen_data.csv" && state.connectedHost === remoteHostIp) {
      runtimeDeletedFiles.add(target);
      saveAvatarProfile({
        ...profile,
        mission: {
          ...profile.mission,
          debtsPurged: true
        }
      });

      return {
        from: "system",
        text: "Dettes purgees. Il reste une derniere trace: toi.",
        hopeMessage: "Bien. Maintenant supprime identity_corrupted.db pour disparaitre completement."
      };
    }

    runtimeDeletedFiles.add(target);
    const missionSignal = advanceMission({ type: "file_deleted_exact", value: target });
    return {
      from: "system",
      text: missionSignal.text ? `Fichier supprime: ${target}\n\n${missionSignal.text}` : `Fichier supprime: ${target}`,
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "nmap") {
    const nmapFlags: string[] = [];
    const nmapTargets: string[] = [];
    for (const a of args) {
      if (a.startsWith("-")) nmapFlags.push(...a.slice(1).split(""));
      else nmapTargets.push(a);
    }
    const target = nmapTargets[0] ?? "127.0.0.1";
    const showVersions = nmapFlags.includes("s") && nmapFlags.includes("V") ||
                         args.includes("-sV") || args.includes("-Sv");

    const portLines = showVersions
      ? [
          `22/tcp   open  ssh      OpenSSH 8.9p1`,
          `80/tcp   open  http     nginx 1.22.1`,
          `443/tcp  filtered https`,
          `2222/tcp open  ssh      h2s_gateway 0.9`,
          `9001/tcp filtered unknown`
        ]
      : [
          `22/tcp   open  ssh`,
          `80/tcp   open  http`,
          `443/tcp  filtered https`,
          `2222/tcp open  h2s-gateway`
        ];

    const missionSignal = advanceMission({ type: "command_seen", value: `nmap ${target}` });
    const baseText = `Starting Nmap :: H2S-Kali-Core\nScan report for ${target}\n${portLines.join("\n")}\n\nNmap done: 1 IP address (1 host up)`;

    // Software module validation: nmap -sV on gateway
    if (showVersions && (target === "10.0.4.2" || target === "relay-d7-node") && !academyState.softwareModuleCompleted) {
      markSoftwareModuleCompleted();
      return {
        from: "nmap",
        text: baseText + `\n\n[NEURAL-SYNC] Secteur-03 validé: Arsenal Logiciel complète.`,
        hopeMessage: "Tu as scanné leurs services avec -sV. Les versions exposent les failles. Retiens ça."
      };
    }

    return {
      from: "nmap",
      text: missionSignal.text ? `${baseText}\n\n${missionSignal.text}` : baseText,
      hopeMessage: missionSignal.hopeMessage
    };
  }

  if (cmd === "ssh") {
    if (!args[0]) {
      return { from: "system", text: "ssh: syntaxe attendue: ssh user@host" };
    }

    const target = args[0];
    const host = target.includes("@") ? target.split("@")[1] : target;

    if (host === remoteHostIp || host === "relay-d7-node") {
      const missionSignal = advanceMission({ type: "command_seen", value: "ssh operator@relay-d7-node" });
      return {
        from: "ssh",
        text: `Connexion etablie vers ${target} (District 7 Gateway).${missionSignal.text ? `\n\n${missionSignal.text}` : ""}`,
        nextState: { connectedHost: remoteHostIp, cwd: "/" },
        hopeMessage:
          missionSignal.hopeMessage ??
          "T'es dedans. Efface d'abord tes dettes dans /archives, puis ton identite dans /system."
      };
    }

    return {
      from: "ssh",
      text: `Connexion etablie vers ${target} (simulation Kali-Core).`,
      nextState: { connectedHost: target, cwd: "/" }
    };
  }

  if (cmd === "exit") {
    return {
      from: "system",
      text: "Session distante fermee.",
      nextState: { connectedHost: null, cwd: "/home/operator" }
    };
  }

  if (cmd === "sudo") {
    if ((args[0] ?? "") === "rm" && (args[1] ?? "") === "-rf") {
      return { from: "H0pe", text: "Doucement cowboy. On n'est pas dans un tuto de chaos." };
    }
    return { from: "sudo", text: "[sudo] mot de passe pour operator: ******** (acces refuse)" };
  }

  const genericEvent = mapCommandToEvent(trimmed, cmd);
  if (genericEvent) {
    const missionSignal = advanceMission(genericEvent);
    if (missionSignal.text) {
      return {
        from: "mission",
        text: missionSignal.text,
        hopeMessage: missionSignal.hopeMessage
      };
    }
  }

  return { from: "system", text: `${cmd}: commande inconnue. Tape help.` };
}
