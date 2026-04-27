import { useEffect, useState } from "react";
import { eventBus } from "../../game/core/EventBus";
import { loadAvatarProfile } from "../../game/core/avatarProfile";

export function HopeDialogOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [dialogLines, setDialogLines] = useState<string[]>([]);

  useEffect(() => {
    const handleHopeDialog = () => {
      const profile = loadAvatarProfile();

      let lines: string[] = [];

      // Select dialog based on mission status
      if (profile.mission.mission02Completed) {
        lines = [
          "H0pe: Bien joué, fantôme. Mais tu as mis le gouvernement en alerte rouge.",
          "Fais profil bas. Le Gouvernement Unique a lancé des drones de recherche.",
          "Si ton Heat monte trop, ils finiront par localiser physiquement ta planque.",
          "Pour l'instant, tu es sauf. Mais sois vigilant."
        ];
      } else if (profile.mission.mission02Started) {
        lines = [
          "H0pe: Tu prépares l'opération Silicon Vault? C'est du lourd.",
          "Assure-toi d'avoir le bon équipement. Un Proxy-v4 minimum.",
          "La banque ne pardonne pas les erreurs.",
          "Reviens quand tu seras prêt."
        ];
      } else {
        lines = [
          "H0pe: Salut. Je suis H0pe, ton contact du réseau souterrain.",
          "Les infos circulent vite dans le District 7. Je tiens mes oreilles ouvertes.",
          "Si tu as besoin de conseils sur les missions, viens me parler.",
          "Sinon, laisse-moi tranquille. Les flics de la Trace rôdent."
        ];
      }

      setDialogLines(lines);
      setIsOpen(true);

      // Auto-close after 8 seconds
      const timer = setTimeout(() => setIsOpen(false), 8000);
      return () => clearTimeout(timer);
    };

    eventBus.on("hope:dialog", handleHopeDialog);
    return () => eventBus.off("hope:dialog", handleHopeDialog);
  }, []);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: "20px",
        left: "20px",
        width: "400px",
        backgroundColor: "rgba(5, 10, 20, 0.95)",
        border: "2px solid #00ff00",
        borderRadius: "8px",
        padding: "16px",
        zIndex: 9999,
        fontFamily: "monospace",
        color: "#00ff00",
        animation: "slideInUp 0.3s ease-out"
      }}
    >
      <style>{`
        @keyframes slideInUp {
          from {
            transform: translateY(100px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `}</style>
      <div style={{ fontSize: "12px", lineHeight: "1.5", marginBottom: "12px" }}>
        {dialogLines.map((line, idx) => (
          <div key={idx} style={{ marginBottom: "8px" }}>
            {line}
          </div>
        ))}
      </div>
      <div style={{ fontSize: "10px", color: "#00aa00", textAlign: "center" }}>
        Fermeture auto dans quelques secondes...
      </div>
    </div>
  );
}
