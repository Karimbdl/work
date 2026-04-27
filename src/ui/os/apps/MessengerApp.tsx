import { useEffect, useMemo, useState } from "react";
import { HOPE_PORTRAIT, getAvatarDisplayName, loadAvatarProfile } from "../../../game/core/avatarProfile";

type Tone = "defiant" | "cautious" | "idealistic";

type Message = {
  from: "H0pe" | "You";
  text: string;
};

type DialogueChoice = {
  id: string;
  label: string;
  playerText: string;
  hopeReply: string;
  nextNode: string;
  toneShift: Tone;
};

type DialogueNode = {
  id: string;
  hopeText: string;
  choices?: DialogueChoice[];
  terminalUnlockHint?: boolean;
};

const ONBOARDING_STORAGE_KEY = "h2s.messenger.onboarding";

type MessengerAppProps = {
  onOpenTerminal: () => void;
  injectedMessage?: string | null;
};

const dialogueGraph: Record<string, DialogueNode> = {
  intro: {
    id: "intro",
    hopeText:
      "Bienvenue dans H2S-Messenger. Le Grand Surplus d'experts a laisse des millions de profils cyber sans place. Le Gouvernement Unique les a remplaces par des IA de conformite.",
    choices: [
      {
        id: "q1-defiant",
        label: "Qu'ils viennent. Je casse leurs pare-feux.",
        playerText: "Qu'ils viennent. Je casse leurs pare-feux.",
        hopeReply: "Offensif. Tu seras utile pour destabiliser leurs gateways.",
        nextNode: "recruitment",
        toneShift: "defiant"
      },
      {
        id: "q1-cautious",
        label: "Je veux rester invisible et vivant.",
        playerText: "Je veux rester invisible et vivant.",
        hopeReply: "Parfait. Les ombres survivent plus longtemps que les heros.",
        nextNode: "recruitment",
        toneShift: "cautious"
      },
      {
        id: "q1-idealistic",
        label: "Je veux rendre le reseau au peuple.",
        playerText: "Je veux rendre le reseau au peuple.",
        hopeReply: "Idealiste. On va canaliser ca en precision chirurgicale.",
        nextNode: "recruitment",
        toneShift: "idealistic"
      }
    ]
  },
  recruitment: {
    id: "recruitment",
    hopeText:
      "Je te recrute parce que tu penses encore comme un humain. District 7 est notre point d'entree. Pourquoi te battre maintenant ?",
    choices: [
      {
        id: "q2-family",
        label: "Leur systeme a deja pris trop de vies.",
        playerText: "Leur systeme a deja pris trop de vies.",
        hopeReply: "Compris. On transforme ta rage en methode.",
        nextNode: "final",
        toneShift: "defiant"
      },
      {
        id: "q2-freedom",
        label: "Je refuse de vivre note par un algorithme.",
        playerText: "Je refuse de vivre note par un algorithme.",
        hopeReply: "Alors on coupe la source du scoring social.",
        nextNode: "final",
        toneShift: "idealistic"
      },
      {
        id: "q2-money",
        label: "Je veux des credits, pas des slogans.",
        playerText: "Je veux des credits, pas des slogans.",
        hopeReply: "H2S paie les resultats. Mission accomplie = transferts immediats.",
        nextNode: "final",
        toneShift: "cautious"
      }
    ]
  },
  final: {
    id: "final",
    hopeText:
      "On t'a tout pris, meme ton nom. H2S est ta seule chance. Ouvre le terminal et commence par scanner ton propre reseau.",
    terminalUnlockHint: true
  }
};

function getStoredOnboarding(): { completed: boolean; tone: Tone | null } {
  const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
  if (!raw) {
    return { completed: false, tone: null };
  }

  try {
    const parsed = JSON.parse(raw) as { completed?: boolean; tone?: Tone };
    return {
      completed: Boolean(parsed.completed),
      tone: parsed.tone ?? null
    };
  } catch {
    return { completed: false, tone: null };
  }
}

function saveOnboarding(value: { completed: boolean; tone: Tone }): void {
  window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(value));
}

export function MessengerApp({ onOpenTerminal, injectedMessage }: MessengerAppProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [tone, setTone] = useState<Tone | null>(null);
  const [activeNodeId, setActiveNodeId] = useState<string>("intro");
  const playerLabel = useMemo(() => getAvatarDisplayName(loadAvatarProfile()), []);

  useEffect(() => {
    const stored = getStoredOnboarding();
    if (stored.completed && stored.tone) {
      setTone(stored.tone);
      setActiveNodeId("final");
      setMessages([
        { from: "H0pe", text: "Canal securise actif. Tu es deja dans mon reseau fantome." },
        { from: "H0pe", text: "Si le Gouvernement Unique ecoute, il n'entendra que du bruit." }
      ]);
      return;
    }

    setMessages([{ from: "H0pe", text: dialogueGraph.intro.hopeText }]);
  }, []);

  useEffect(() => {
    if (!injectedMessage) {
      return;
    }

    setMessages((prev) => {
      if (prev.some((message) => message.from === "H0pe" && message.text === injectedMessage)) {
        return prev;
      }
      return [{ from: "H0pe", text: injectedMessage }, ...prev];
    });
  }, [injectedMessage]);

  const activeNode = dialogueGraph[activeNodeId];

  const chooseBranch = (choice: DialogueChoice): void => {
    setTone(choice.toneShift);
    const nextNode = dialogueGraph[choice.nextNode];

    setMessages((prev) => [
      ...prev,
      { from: "You", text: choice.playerText },
      { from: "H0pe", text: choice.hopeReply },
      { from: "H0pe", text: nextNode.hopeText }
    ]);

    setActiveNodeId(nextNode.id);

    if (nextNode.id === "final") {
      saveOnboarding({ completed: true, tone: choice.toneShift });
    }
  };

  const toneBadge = useMemo(() => {
    if (!tone) {
      return "Onboarding";
    }
    if (tone === "defiant") {
      return "Tone: Combatif";
    }
    if (tone === "cautious") {
      return "Tone: Precaution";
    }
    return "Tone: Idealiste";
  }, [tone]);

  return (
    <div className="messenger-app">
      <div className="messenger-header">
        <strong>H2S-Messenger</strong>
        <span>{toneBadge}</span>
      </div>

      <div className="messenger-thread">
        {messages.map((msg, index) => (
          <div key={`${msg.from}-${index}`} className={`messenger-line ${msg.from === "You" ? "is-user" : "is-hope"}`}>
            <span className="messenger-author">
              {msg.from === "H0pe" && <img src={HOPE_PORTRAIT} alt="H0pe portrait" className="messenger-portrait" />}
              {msg.from === "You" ? playerLabel : msg.from}
            </span>
            <p>{msg.text}</p>
          </div>
        ))}
      </div>

      {activeNode.choices && (
        <div className="messenger-choices">
          {activeNode.choices.map((choice) => (
            <button key={choice.id} type="button" onClick={() => chooseBranch(choice)}>
              {choice.label}
            </button>
          ))}
        </div>
      )}

      {activeNode.terminalUnlockHint && (
        <div className="messenger-hint">
          <span>Hint: commence par nmap 10.0.4.2 puis infiltre /system</span>
          <button type="button" onClick={onOpenTerminal}>Open Kali-Core</button>
        </div>
      )}
    </div>
  );
}
