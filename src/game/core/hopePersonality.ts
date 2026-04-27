/**
 * H0pe Personality Module
 *
 * Defines H0pe's personality and reaction system.
 * Structured with an adapter interface for future LLM (AI) connection.
 *
 * Personality traits: cynique, protectrice
 * Reactions are triggered by terminal commands and game events.
 */

export type HopePersonality = "cynique" | "protectrice" | "neutre";

export type HopeContext = {
  command:       string;
  output?:       string;
  isError?:      boolean;
  missionActive?: boolean;
  heat?:         number;
  traceLevel?:   number;
  sessionCount?: number;
};

export type HopeReaction = {
  message:     string;
  personality: HopePersonality;
  priority:    "low" | "medium" | "high";
};

// ─── Rule-based reaction hooks ───────────────────────────────────────────────

type ReactionHook = {
  pattern:     RegExp | string;
  reactions:   string[];
  personality: HopePersonality;
  priority:    "low" | "medium" | "high";
  chance?:     number; // 0–1, default varies by priority
};

const COMMAND_HOOKS: ReactionHook[] = [
  {
    pattern:     /^rm\s+.*\.db/,
    personality: "protectrice",
    priority:    "high",
    chance:      0.9,
    reactions: [
      "Tu effaces une existence. Fais ça bien.",
      "Une fois supprimé, c'est définitif. C'est pour ça qu'on le fait.",
      "Le système Empire garde des sauvegardes. Toi, pas d'excuses."
    ]
  },
  {
    pattern:     /^ssh/,
    personality: "cynique",
    priority:    "medium",
    chance:      0.6,
    reactions: [
      "Connexion SSH établie. Le chrono de traçage tourne.",
      "Bienvenue dans leur système. Ne t'y installe pas.",
      "SSH. Le pont entre toi et leur réseau. Reste invisible."
    ]
  },
  {
    pattern:     /^nmap/,
    personality: "cynique",
    priority:    "medium",
    chance:      0.6,
    reactions: [
      "Scan réseau. Tu cartographies leur terrain avant de frapper.",
      "Chaque port ouvert est une fenêtre qu'ils ont oubliée.",
      "nmap. L'outil des gens qui savent que l'information est une arme."
    ]
  },
  {
    pattern:     /^grep/,
    personality: "cynique",
    priority:    "low",
    chance:      0.25,
    reactions: [
      "grep. Cherche dans le bruit pour trouver le signal.",
      "Les données brutes ne valent rien. C'est le pattern qui compte.",
      "Filtrer, c'est déjà comprendre."
    ]
  },
  {
    pattern:     /^cat\s+.*\.txt/,
    personality: "protectrice",
    priority:    "low",
    chance:      0.2,
    reactions: [
      "Les fichiers txt sont souvent les seules preuves qui restent.",
      "Lis. Mémorise. Puis efface si nécessaire.",
      "L'information est une arme. Connais tes armes."
    ]
  },
  {
    pattern:     /^sudo/,
    personality: "cynique",
    priority:    "medium",
    chance:      0.55,
    reactions: [
      "sudo. Les privilèges root ne s'obtiennent pas. Ils se prennent.",
      "Avec les droits root vient la responsabilité de ne pas se faire choper.",
      "Root. Le niveau où les erreurs sont irréversibles."
    ]
  },
  {
    pattern:     /^ping/,
    personality: "neutre",
    priority:    "low",
    chance:      0.15,
    reactions: [
      "Ping. Tu vérifies si la cible respire encore.",
      "Le réseau ne ment pas. Contrairement aux gens.",
      "32 bytes. Minuscule signal dans un océan de data."
    ]
  },
  {
    pattern:     "help",
    personality: "cynique",
    priority:    "low",
    chance:      0.3,
    reactions: [
      "help. Bon réflexe. Les faibles demandent de l'aide. Les intelligents aussi.",
      "Je te donne les outils. C'est toi qui dois apprendre à t'en servir.",
      "Le manuel, c'est pour les débutants. Lis-le quand même."
    ]
  },
  {
    pattern:     /^mission/,
    personality: "protectrice",
    priority:    "low",
    chance:      0.2,
    reactions: [
      "Les missions ne sont pas des exercices. Les erreurs ont des conséquences.",
      "Lis le statut. Comprends l'objectif. Agis.",
      "Chaque mission est une pièce du puzzle. Ne brûle pas les étapes."
    ]
  },
  {
    pattern:     /^ls(\s|$)/,
    personality: "neutre",
    priority:    "low",
    chance:      0.1,
    reactions: [
      "Regarde. Les opérateurs qui ne regardent pas marchent dans le vide.",
      "Connais ton terrain avant de bouger."
    ]
  },
  {
    pattern:     /^rm\s+.*\.csv/,
    personality: "protectrice",
    priority:    "high",
    chance:      0.95,
    reactions: [
      "Ces données sont des vies. Supprime-les avec intention.",
      "citizen_data.csv. Les dettes de gens réels. Efface-les.",
      "Purger ces dossiers, c'est un acte politique."
    ]
  }
];

// Reactions on error output
const ERROR_HOOKS: string[] = [
  "Erreur. Le terminal ne ment pas. Réessaie.",
  "Syntaxe incorrecte. L'Empire n'a pas ces problèmes-là.",
  "Le terminal ne pardonne pas. C'est pour ça qu'il est honnête.",
  "Raté. Mais les rats apprennent vite.",
  "Commande inconnue. Le système attendait autre chose."
];

// Reactions when heat is dangerously high
const HEAT_HOOKS: string[] = [
  "Ton HEAT est critique. Tu es sur leur radar. Reste discret.",
  "Trop chaud. Déconnecte-toi ou prépare-toi à combattre.",
  "Le signal de trace grimpe. Ralentis.",
  "HEAT > 70. Les Sentinelles approchent. Sois prêt."
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Deterministic pseudo-random picker – same seed → same pick */
function pickReaction(reactions: string[], seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 2654435761);
  }
  return reactions[Math.abs(h) % reactions.length];
}

// ─── Main API ─────────────────────────────────────────────────────────────────

/**
 * Returns a contextual H0pe reaction for a given terminal command/context.
 * Returns null if H0pe decides to stay silent this time.
 */
export function getHopeReaction(context: HopeContext): HopeReaction | null {
  const cmd = context.command.trim().toLowerCase();

  // High heat warning (30% chance when heat > 70)
  if (context.heat !== undefined && context.heat > 70 && Math.random() < 0.3) {
    return {
      message:     pickReaction(HEAT_HOOKS, cmd),
      personality: "protectrice",
      priority:    "high"
    };
  }

  // Error reaction (40% chance)
  if (context.isError && Math.random() < 0.4) {
    return {
      message:     pickReaction(ERROR_HOOKS, cmd),
      personality: "cynique",
      priority:    "medium"
    };
  }

  // Command-specific reactions
  for (const hook of COMMAND_HOOKS) {
    const matches =
      typeof hook.pattern === "string"
        ? cmd.includes(hook.pattern)
        : hook.pattern.test(cmd);

    if (!matches) continue;

    const threshold = hook.chance ?? (hook.priority === "high" ? 0.8 : hook.priority === "medium" ? 0.5 : 0.2);
    if (Math.random() > threshold) continue;

    return {
      message:     pickReaction(hook.reactions, cmd),
      personality: hook.personality,
      priority:    hook.priority
    };
  }

  return null;
}

// ─── LLM Adapter Interface (prepared for future AI connection) ────────────────

/**
 * Interface for swapping in an LLM-based H0pe response engine.
 * Implement this and call setHopeAdapter() to connect a real AI.
 *
 * Contract:
 * - getResponse() receives the full HopeContext
 * - Returns a string message (H0pe's voice) or empty string for silence
 * - Must be async (network calls to LLM backend expected)
 */
export interface LLMHopeAdapter {
  getResponse(context: HopeContext): Promise<string>;
}

/** Default rule-based adapter (no LLM dependency) */
export const ruleBasedHopeAdapter: LLMHopeAdapter = {
  async getResponse(context: HopeContext): Promise<string> {
    const reaction = getHopeReaction(context);
    return reaction?.message ?? "";
  }
};

let _activeAdapter: LLMHopeAdapter = ruleBasedHopeAdapter;

/** Replace the default adapter with an LLM-based one */
export function setHopeAdapter(adapter: LLMHopeAdapter): void {
  _activeAdapter = adapter;
}

export function getHopeAdapter(): LLMHopeAdapter {
  return _activeAdapter;
}
