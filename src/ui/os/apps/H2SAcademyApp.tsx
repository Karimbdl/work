// NEURAL-SYNC // H2S INDUCTION PROTOCOL
// Replaces classical course format with cyberpunk terrain briefings
import { useEffect, useMemo, useState } from "react";
import {
  ACADEMY_BASICS_UPDATED_EVENT,
  loadAcademyBasicsState,
  type AcademyBasicsState
} from "../../../game/core/academyBasics";

// ─── Sector definitions ──────────────────────────────────────────────────────

type SectorId = "networking" | "os" | "software" | "defense";

type Sector = {
  id:         SectorId;
  code:       string;
  title:      string;
  subtitle:   string;
  loreTag:    string;
  briefing:   string[];
  objective:  string;
  validation: string;
  isDone:     (state: AcademyBasicsState) => boolean;
};

const SECTORS: Sector[] = [
  {
    id:       "networking",
    code:     "SECTEUR-01",
    title:    "Architecture Réseau",
    subtitle: "IPv4 // Routage // DNS",
    loreTag:  "RÉSEAU-DE-CONTRÔLE",
    briefing: [
      "L'Empire a divisé la ville en sous-réseaux. Chaque quartier est une plage IP.",
      "District-7 : 10.77.7.0/24. Le vôtre. Contrôlé. Surveillé.",
      "Une IPv4, c'est une adresse dans la Matrice. 4 octets. 32 bits. Identité numérique.",
      "La Gateway est le poste-frontière — toute connexion externe passe par elle.",
      "Le DNS est le Grand Annuaire de l'Empire. Il traduit les noms en coordonnées.",
      "Savoir pinguer une IP, c'est savoir si une cible est en vie. Essentiel."
    ],
    objective:  "Prouve que tu maîtrises les coordonnées réseau.",
    validation: "ping 10.77.7.42",
    isDone:     (s) => s.networkingFundamentalsCompleted
  },
  {
    id:       "os",
    code:     "SECTEUR-02",
    title:    "Noyau OS",
    subtitle: "Kernel // Linux // Arborescence",
    loreTag:  "COUCHE-SYSTÈME",
    briefing: [
      "Le Kernel arbitre tout : CPU, mémoire, I/O. Il est la loi dans la machine.",
      "Linux est le seul OS que l'Empire ne contrôle pas complètement — pour l'instant.",
      "L'arborescence / est la racine. Tout part de là.",
      "/home est le territoire des utilisateurs. /root est le domaine du Super-Opérateur.",
      "/etc contient la configuration système — les règles que personne ne lit.",
      "Connais l'arborescence. C'est la carte du terrain ennemi."
    ],
    objective:  "Navigue le système de fichiers et lis le fichier de briefing kernel.",
    validation: "cat /root/OS_Basics.txt",
    isDone:     (s) => s.osKernelBasicsCompleted
  },
  {
    id:       "software",
    code:     "SECTEUR-03",
    title:    "Arsenal Logiciel",
    subtitle: "nmap // Services // Ports",
    loreTag:  "OUTIL-OFFENSIF",
    briefing: [
      "nmap est ton scanner. Il cartographie les services actifs sur un hôte distant.",
      "Chaque port ouvert est une surface d'attaque. Chaque service est une information.",
      "Port 22 → SSH. Port 80 → HTTP. Port 443 → HTTPS. Mémorise-les.",
      "-sV active la détection de version. Tu sais ce qui tourne, pas juste si ça tourne.",
      "L'Empire a des services actifs 24h/24. Identifie-les avant d'agir.",
      "Un opérateur qui ne scanne pas avant d'attaquer est un opérateur mort."
    ],
    objective:  "Lance un scan de version sur la gateway du secteur.",
    validation: "nmap -sV 10.0.4.2",
    isDone:     (s) => s.softwareModuleCompleted
  },
  {
    id:       "defense",
    code:     "SECTEUR-04",
    title:    "Contre-Surveillance",
    subtitle: "Logs // Auth // grep",
    loreTag:  "DÉFENSE-ACTIVE",
    briefing: [
      "L'Empire enregistre tout. /var/log/auth.log trace chaque tentative de connexion.",
      "grep te permet d'extraire le signal du bruit. C'est ton outil d'analyse principal.",
      "Cherche les patterns. Une connexion 'Accepted' révèle qui a accès au système.",
      "Les logs ne mentent pas — sauf quand quelqu'un les a altérés.",
      "Comprendre les logs ennemis, c'est comprendre leurs mouvements.",
      "Un bon opérateur sait lire l'histoire d'un système dans ses fichiers de log."
    ],
    objective:  "Analyse les logs d'authentification. Filtre les accès acceptés.",
    validation: `grep -i "accepted" /var/log/auth.log`,
    isDone:     (s) => s.defenseModuleCompleted
  }
];

// ─── Network diagram node data ───────────────────────────────────────────────

type NetNodeKey = "operator" | "gateway" | "dns" | "target";

const NET_NODES: Record<NetNodeKey, { title: string; technical: string; lore: string }> = {
  operator: {
    title:     "Operator Node",
    technical: "Source de toutes les trames. Ton endpoint dans la Matrice.",
    lore:      "Toi — le fantôme qui trace les lignes. Adresse: 10.77.7.1"
  },
  gateway: {
    title:     "Gateway :: District-7",
    technical: "Route les paquets vers les réseaux extérieurs au sous-réseau local.",
    lore:      "Le poste-frontière du District-7. Toute sortie passe ici."
  },
  dns: {
    title:     "DNS Relay",
    technical: "Résout les noms de domaine en adresses IPv4.",
    lore:      "Le Grand Annuaire de l'Empire. Il traduit les noms en coordonnées."
  },
  target: {
    title:     "Target :: 10.77.7.42",
    technical: "Hôte cible. 4 octets. Identité unique sur le réseau.",
    lore:      "Les IP sont les coordonnées de nos ennemis dans la Matrice."
  }
};

type FsNodeId = "root" | "home" | "operator" | "hope" | "rootDir" | "osBasics" | "etc" | "networkConf" | "var" | "log";

const FS_NODES: Array<{ id: FsNodeId; label: string; description: string; kind: "dir" | "file"; depth: number }> = [
  {
    id: "root",
    label: "/",
    description: "La racine: tout le systeme de fichiers demarre ici.",
    kind: "dir",
    depth: 0
  },
  {
    id: "home",
    label: "home/",
    description: "Zone des utilisateurs standards.",
    kind: "dir",
    depth: 1
  },
  {
    id: "operator",
    label: "operator/",
    description: "Session de l'operateur principal.",
    kind: "dir",
    depth: 2
  },
  {
    id: "hope",
    label: "hope/",
    description: "Workspace local de H0pe.",
    kind: "dir",
    depth: 2
  },
  {
    id: "rootDir",
    label: "root/",
    description: "Domaine super-utilisateur. Acces sensible.",
    kind: "dir",
    depth: 1
  },
  {
    id: "osBasics",
    label: "OS_Basics.txt",
    description: "Briefing kernel requis pour valider le secteur.",
    kind: "file",
    depth: 2
  },
  {
    id: "etc",
    label: "etc/",
    description: "Configurations systeme globales.",
    kind: "dir",
    depth: 1
  },
  {
    id: "networkConf",
    label: "network.conf",
    description: "Parametrage reseau du host.",
    kind: "file",
    depth: 2
  },
  {
    id: "var",
    label: "var/",
    description: "Donnees runtime, buffers et historiques.",
    kind: "dir",
    depth: 1
  },
  {
    id: "log",
    label: "log/",
    description: "Journaux systeme: indispensable pour la defense.",
    kind: "dir",
    depth: 2
  }
];

type ServiceState = "OPEN" | "FILTERED";

const SERVICE_ROWS: Array<{ port: number; service: string; state: ServiceState; version: string; summary: string }> = [
  {
    port: 22,
    service: "SSH",
    state: "OPEN",
    version: "OpenSSH 8.9p1",
    summary: "Point d'entree admin distant. Priorite haute."
  },
  {
    port: 80,
    service: "HTTP",
    state: "OPEN",
    version: "nginx 1.22.1",
    summary: "Surface web publique classique."
  },
  {
    port: 443,
    service: "HTTPS",
    state: "FILTERED",
    version: "nginx TLS gateway",
    summary: "Service masque ou filtre par firewall."
  },
  {
    port: 2222,
    service: "h2s_gateway",
    state: "OPEN",
    version: "h2s-relay 0.7",
    summary: "Tunnel interne specifique au secteur."
  },
  {
    port: 9001,
    service: "tor-relay",
    state: "FILTERED",
    version: "obfs4 bridge",
    summary: "Relais obscurci, visibilite partielle."
  }
];

const AUTH_LOG_LINES: Array<{ line: string; accepted: boolean }> = [
  { line: "Apr 17 20:14:11 sshd[1138]: Accepted password for guest", accepted: true },
  { line: "Apr 17 20:16:03 sshd[1139]: Failed password for root", accepted: false },
  { line: "Apr 17 20:16:05 sshd[1140]: Failed password for root", accepted: false },
  { line: "Apr 17 20:19:44 sshd[1141]: Accepted publickey for operator", accepted: true },
  { line: "Apr 17 21:02:17 sshd[1155]: Connection closed by 10.0.1.7", accepted: false }
];

// ─── Component ───────────────────────────────────────────────────────────────

export function H2SAcademyApp() {
  const [academyState, setAcademyState] = useState<AcademyBasicsState>(
    () => loadAcademyBasicsState()
  );
  const [activeSector, setActiveSector] = useState<SectorId>("networking");
  const [selectedNode, setSelectedNode] = useState<NetNodeKey>("target");
  const [briefingLine, setBriefingLine] = useState(0);
  const [briefingMode, setBriefingMode] = useState<"compact" | "detail">("compact");
  const [autoBriefing, setAutoBriefing] = useState(true);
  const [selectedFsNode, setSelectedFsNode] = useState<FsNodeId>("rootDir");
  const [serviceFilter, setServiceFilter] = useState<"all" | "open">("all");
  const [selectedPort, setSelectedPort] = useState<number>(22);
  const [acceptedOnly, setAcceptedOnly] = useState(true);
  const [selectedLogIndex, setSelectedLogIndex] = useState(0);

  useEffect(() => {
    const sync = () => setAcademyState(loadAcademyBasicsState());
    window.addEventListener(ACADEMY_BASICS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(ACADEMY_BASICS_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    setBriefingLine(0);
    setAutoBriefing(true);
    setSelectedLogIndex(0);
  }, [activeSector]);

  // Auto-advance briefing lines for a smoother, less invasive reading flow.
  useEffect(() => {
    if (!autoBriefing) return;
    const sector = SECTORS.find((s) => s.id === activeSector)!;
    const interval = window.setInterval(() => {
      setBriefingLine((prev) => {
        if (prev >= sector.briefing.length - 1) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearInterval(interval);
  }, [activeSector, autoBriefing]);

  const sector = useMemo(() => SECTORS.find((s) => s.id === activeSector)!, [activeSector]);
  const selectedNetNode = useMemo(() => NET_NODES[selectedNode], [selectedNode]);
  const selectedFsMeta = useMemo(() => FS_NODES.find((n) => n.id === selectedFsNode) ?? FS_NODES[0], [selectedFsNode]);
  const selectedService = useMemo(
    () => SERVICE_ROWS.find((row) => row.port === selectedPort) ?? SERVICE_ROWS[0],
    [selectedPort]
  );
  const visibleServices = useMemo(
    () => SERVICE_ROWS.filter((row) => serviceFilter === "all" || row.state === "OPEN"),
    [serviceFilter]
  );
  const visibleLogs = useMemo(
    () => AUTH_LOG_LINES.filter((entry) => !acceptedOnly || entry.accepted),
    [acceptedOnly]
  );
  const selectedLog = visibleLogs[selectedLogIndex] ?? visibleLogs[0] ?? null;
  const completedCount = SECTORS.filter((s) => s.isDone(academyState)).length;
  const revealedBriefing = sector.briefing.slice(0, briefingLine + 1);
  const visibleBriefing =
    briefingMode === "compact" ? revealedBriefing.slice(Math.max(0, revealedBriefing.length - 2)) : revealedBriefing;
  const hiddenBriefingCount = Math.max(0, revealedBriefing.length - visibleBriefing.length);

  return (
    <div className="neural-sync-app">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <header className="neural-sync-header">
        <div className="neural-sync-header-top">
          <span className="neural-sync-tag">NEURAL-SYNC // H2S INDUCTION PROTOCOL</span>
          <span className="neural-sync-progress">{completedCount}/{SECTORS.length} SECTEURS</span>
        </div>
        <p className="neural-sync-hope-intro">
          H0pe: "Briefing terrain, version claire. Tu prends l'info utile, sans surcharge."
        </p>
      </header>

      {/* ── Sector tabs ────────────────────────────────────────────── */}
      <div className="neural-sync-tabs">
        {SECTORS.map((s) => {
          const done = s.isDone(academyState);
          return (
            <button
              key={s.id}
              className={`neural-sync-tab ${activeSector === s.id ? "is-active" : ""} ${done ? "is-done" : ""}`}
              onClick={() => setActiveSector(s.id)}
            >
              <span className="neural-sync-tab-code">{s.code}</span>
              <span className="neural-sync-tab-title">{s.title}</span>
              {done && <span className="neural-sync-tab-check">✓</span>}
            </button>
          );
        })}
      </div>

      {/* ── Body ───────────────────────────────────────────────────── */}
      <div className="neural-sync-body">

        {/* Left: Field Briefing */}
        <section className="neural-sync-briefing">
          <div className="neural-sync-briefing-header">
            <span className="neural-sync-lore-tag">[{sector.loreTag}]</span>
            <h4>{sector.title}</h4>
            <p className="neural-sync-subtitle">{sector.subtitle}</p>
            <div className="neural-sync-briefing-controls">
              <button
                className={`neural-sync-chip ${briefingMode === "compact" ? "is-active" : ""}`}
                onClick={() => setBriefingMode("compact")}
              >
                Compact
              </button>
              <button
                className={`neural-sync-chip ${briefingMode === "detail" ? "is-active" : ""}`}
                onClick={() => setBriefingMode("detail")}
              >
                Detail
              </button>
              <button
                className={`neural-sync-chip ${autoBriefing ? "is-active" : ""}`}
                onClick={() => setAutoBriefing((prev) => !prev)}
              >
                {autoBriefing ? "Pause briefing" : "Reprendre"}
              </button>
            </div>
          </div>

          <div className="neural-sync-briefing-lines">
            {hiddenBriefingCount > 0 && (
              <p className="neural-sync-bline is-muted">+{hiddenBriefingCount} ligne(s) precedente(s)</p>
            )}
            {visibleBriefing.map((line, i) => (
              <p key={`${hiddenBriefingCount + i}-${line}`} className={`neural-sync-bline ${i === visibleBriefing.length - 1 ? "is-current" : ""}`}>
                <span className="neural-sync-cursor">&gt;</span> {line}
              </p>
            ))}
          </div>

          <div className="neural-sync-task">
            <div className="neural-sync-task-label">OBJECTIF TERRAIN</div>
            <p>{sector.objective}</p>
            <code className="neural-sync-cmd">{sector.validation}</code>
            <div className={`neural-sync-badge ${sector.isDone(academyState) ? "is-done" : ""}`}>
              {sector.isDone(academyState) ? "SECTEUR VALIDÉ ✓" : "EN ATTENTE DE VALIDATION"}
            </div>
          </div>
        </section>

        {/* Right: Contextual visual panel */}
        <section className="neural-sync-visual">

          {activeSector === "networking" && (
            <div className="neural-sync-net-panel">
              <div className="neural-sync-panel-label">TOPOLOGIE :: DISTRICT-7</div>
              <svg
                className="neural-sync-svg"
                viewBox="0 0 640 200"
                role="img"
                aria-label="Topologie réseau District-7"
              >
                <line x1="113" y1="100" x2="245" y2="100" className="net-link" />
                <line x1="305" y1="100" x2="435" y2="100" className="net-link" />
                <line x1="495" y1="100" x2="567" y2="100" className="net-link" />

                <g className={`net-node ${selectedNode === "operator" ? "is-active" : ""}`} onClick={() => setSelectedNode("operator")}>
                  <circle cx="85" cy="100" r="26" />
                  <text x="85" y="105" textAnchor="middle" fontSize="10">YOU</text>
                </g>
                <g className={`net-node ${selectedNode === "gateway" ? "is-active" : ""}`} onClick={() => setSelectedNode("gateway")}>
                  <rect x="245" y="76" width="60" height="48" rx="9" />
                  <text x="275" y="105" textAnchor="middle" fontSize="10">GW</text>
                </g>
                <g className={`net-node ${selectedNode === "dns" ? "is-active" : ""}`} onClick={() => setSelectedNode("dns")}>
                  <rect x="435" y="76" width="60" height="48" rx="9" />
                  <text x="465" y="105" textAnchor="middle" fontSize="10">DNS</text>
                </g>
                <g className={`net-node is-target ${selectedNode === "target" ? "is-active" : ""}`} onClick={() => setSelectedNode("target")}>
                  <circle cx="595" cy="100" r="26" />
                  <text x="595" y="105" textAnchor="middle" fontSize="9">IP</text>
                </g>

                <text x="85"  y="148" textAnchor="middle" className="net-label">Operator</text>
                <text x="275" y="148" textAnchor="middle" className="net-label">Gateway</text>
                <text x="465" y="148" textAnchor="middle" className="net-label">DNS</text>
                <text x="595" y="148" textAnchor="middle" className="net-label">10.77.7.42</text>
              </svg>

              <div className="neural-sync-node-card">
                <strong>{selectedNetNode.title}</strong>
                <p>{selectedNetNode.technical}</p>
                <p className="net-node-lore">{selectedNetNode.lore}</p>
              </div>
            </div>
          )}

          {activeSector === "os" && (
            <div className="neural-sync-os-panel">
              <div className="neural-sync-panel-label">ARBORESCENCE :: LINUX KERNEL</div>
              <div className="neural-sync-fs-tree">
                {FS_NODES.map((node) => (
                  <button
                    key={node.id}
                    className={`fs-node fs-depth-${node.depth} ${node.kind === "dir" ? "fs-dir" : "fs-file"} ${selectedFsNode === node.id ? "is-active" : ""} ${node.id === "rootDir" ? "is-highlight" : ""}`}
                    onClick={() => setSelectedFsNode(node.id)}
                  >
                    {node.label}
                  </button>
                ))}
              </div>
              <div className="neural-sync-info-card">
                <strong>{selectedFsMeta.label}</strong>
                <p>{selectedFsMeta.description}</p>
              </div>
              <p className="neural-sync-hint">
                H0pe: "cd /root puis cat OS_Basics.txt. Simple. Direct. Comme le Kernel."
              </p>
            </div>
          )}

          {activeSector === "software" && (
            <div className="neural-sync-software-panel">
              <div className="neural-sync-panel-label">SERVICES :: PORT MAP</div>
              <div className="neural-sync-toolbar">
                <button
                  className={`neural-sync-chip ${serviceFilter === "all" ? "is-active" : ""}`}
                  onClick={() => setServiceFilter("all")}
                >
                  Tous
                </button>
                <button
                  className={`neural-sync-chip ${serviceFilter === "open" ? "is-active" : ""}`}
                  onClick={() => setServiceFilter("open")}
                >
                  Open uniquement
                </button>
              </div>
              <table className="neural-sync-port-table">
                <thead>
                  <tr><th>PORT</th><th>SERVICE</th><th>ÉTAT</th></tr>
                </thead>
                <tbody>
                  {visibleServices.map((row) => (
                    <tr key={row.port} className={selectedPort === row.port ? "is-active" : ""} onClick={() => setSelectedPort(row.port)}>
                      <td>{row.port}</td>
                      <td>{row.service}</td>
                      <td className={row.state === "OPEN" ? "port-open" : "port-filtered"}>{row.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="neural-sync-info-card">
                <strong>{selectedService.service} :{selectedService.port}</strong>
                <p>{selectedService.version}</p>
                <p>{selectedService.summary}</p>
              </div>
              <p className="neural-sync-hint">
                H0pe: "nmap -sV révèle les versions de services. La version, c'est la faiblesse."
              </p>
            </div>
          )}

          {activeSector === "defense" && (
            <div className="neural-sync-defense-panel">
              <div className="neural-sync-panel-label">AUTH LOG :: EXTRAIT</div>
              <div className="neural-sync-toolbar">
                <button
                  className={`neural-sync-chip ${acceptedOnly ? "is-active" : ""}`}
                  onClick={() => {
                    setAcceptedOnly(true);
                    setSelectedLogIndex(0);
                  }}
                >
                  Accepted uniquement
                </button>
                <button
                  className={`neural-sync-chip ${!acceptedOnly ? "is-active" : ""}`}
                  onClick={() => {
                    setAcceptedOnly(false);
                    setSelectedLogIndex(0);
                  }}
                >
                  Tous les events
                </button>
              </div>
              <div className="neural-sync-log-viewer">
                {visibleLogs.map((entry, index) => (
                  <button
                    key={`${entry.line}-${index}`}
                    className={`log-line ${entry.accepted ? "log-ok" : ""} ${index === selectedLogIndex ? "is-active" : ""}`}
                    onClick={() => setSelectedLogIndex(index)}
                  >
                    {entry.accepted ? entry.line.replace("Accepted", "ACCEPTED") : entry.line}
                  </button>
                ))}
              </div>
              {selectedLog && (
                <div className="neural-sync-info-card">
                  <strong>{selectedLog.accepted ? "Session validee" : "Tentative suspecte"}</strong>
                  <p>{selectedLog.line}</p>
                </div>
              )}
              <p className="neural-sync-hint">
                H0pe: "grep -i 'accepted' filtre les succès. Qui a accès, c'est qui tu dois surveiller."
              </p>
            </div>
          )}

        </section>
      </div>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <footer className="neural-sync-footer">
        {completedCount < SECTORS.length
          ? `INDUCTION ${completedCount}/${SECTORS.length} — Complète tous les secteurs pour débloquer l'accès aux missions.`
          : "INDUCTION COMPLÈTE — Tu es opérationnel. H0pe: \"Maintenant on travaille.\""}
      </footer>
    </div>
  );
}
