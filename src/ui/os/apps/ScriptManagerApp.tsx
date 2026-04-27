import { useMemo, useState } from "react";
import { loadAvatarProfile, saveAvatarProfile } from "../../../game/core/avatarProfile";
import { AVAILABLE_SCRIPTS, getOwnedScripts } from "../../../game/core/scripts";

type ScriptManagerAppProps = {
  onClose?: () => void;
};

export function ScriptManagerApp({ onClose }: ScriptManagerAppProps) {
  const profile = useMemo(() => loadAvatarProfile(), []);
  const ownedScripts = useMemo(() => getOwnedScripts(profile.owned), [profile.owned]);
  const [equippedScripts, setEquippedScripts] = useState(profile.equippedScripts.slice(0, 3));

  const handleEquip = (scriptId: string) => {
    if (equippedScripts.includes(scriptId)) {
      // Unequip
      setEquippedScripts(equippedScripts.filter((s) => s !== scriptId));
    } else {
      // Equip (max 3)
      if (equippedScripts.length < 3) {
        setEquippedScripts([...equippedScripts, scriptId]);
      }
    }
  };

  const handleSave = () => {
    const updated = { ...profile, equippedScripts };
    saveAvatarProfile(updated);
    alert("Scripts équipés sauvegardés!");
  };

  const remainingSlots = 3 - equippedScripts.length;

  return (
    <div style={{ padding: "16px", color: "#00ff00", fontFamily: "monospace" }}>
      <header style={{ marginBottom: "12px", borderBottom: "1px solid #00ff00", paddingBottom: "8px" }}>
        <h3 style={{ margin: "0 0 4px" }}>Script-Manager v2.1</h3>
        <p style={{ margin: 0, fontSize: "12px", color: "#00aa00" }}>
          Équipez jusqu'à 3 scripts pour le combat. Les scripts équipés augmentent vos chances.
        </p>
      </header>

      <section style={{ marginBottom: "16px" }}>
        <h4 style={{ color: "#ffaa00", marginBottom: "8px" }}>📦 Scripts Disponibles ({ownedScripts.length})</h4>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "8px" }}>
          {ownedScripts.length > 0 ? (
            ownedScripts.map((scriptId) => {
              const script = AVAILABLE_SCRIPTS[scriptId];
              const isEquipped = equippedScripts.includes(scriptId);
              return (
                <div
                  key={scriptId}
                  style={{
                    border: isEquipped ? "2px solid #00ff00" : "1px solid #00aa00",
                    padding: "8px",
                    borderRadius: "4px",
                    backgroundColor: isEquipped ? "rgba(0, 255, 0, 0.1)" : "rgba(0, 170, 0, 0.05)",
                    cursor: "pointer",
                    transition: "all 0.2s"
                  }}
                  onClick={() => handleEquip(scriptId)}
                >
                  <div style={{ fontWeight: "bold", fontSize: "13px" }}>
                    {isEquipped ? "✓ " : "○ "} {script.name}
                  </div>
                  <div style={{ fontSize: "11px", color: "#00cc00", marginTop: "4px" }}>
                    {script.effect}
                  </div>
                </div>
              );
            })
          ) : (
            <p style={{ gridColumn: "1 / -1", color: "#ff8787", fontSize: "12px" }}>
              Aucun script possédé. Achetez des scripts au Black Market.
            </p>
          )}
        </div>
      </section>

      <section style={{ marginBottom: "16px" }}>
        <h4 style={{ color: "#ffaa00", marginBottom: "8px" }}>⚙ Équipement Actif ({equippedScripts.length}/3)</h4>
        <div style={{ minHeight: "60px", border: "1px dashed #00ff00", padding: "8px", borderRadius: "4px", backgroundColor: "rgba(0, 255, 0, 0.05)" }}>
          {equippedScripts.length > 0 ? (
            <ul style={{ margin: "0", paddingLeft: "16px", fontSize: "12px" }}>
              {equippedScripts.map((scriptId) => (
                <li key={scriptId} style={{ marginBottom: "4px" }}>
                  <strong>{AVAILABLE_SCRIPTS[scriptId as keyof typeof AVAILABLE_SCRIPTS].name}</strong>
                  <span
                    style={{
                      marginLeft: "8px",
                      cursor: "pointer",
                      color: "#ff4444",
                      fontSize: "10px"
                    }}
                    onClick={() => handleEquip(scriptId)}
                  >
                    [RETIRER]
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: "0", fontSize: "12px", color: "#00aa00" }}>
              Sélectionnez jusqu'à {remainingSlots} scripts pour commencer.
            </p>
          )}
        </div>
      </section>

      <div style={{ display: "flex", gap: "8px", justifyContent: "space-between" }}>
        <button
          onClick={handleSave}
          style={{
            padding: "8px 12px",
            backgroundColor: "#00ff00",
            color: "#000",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontWeight: "bold",
            fontSize: "12px"
          }}
        >
          SAUVEGARDER ÉQUIPEMENT
        </button>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              padding: "8px 12px",
              backgroundColor: "transparent",
              color: "#00ff00",
              border: "1px solid #00ff00",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "12px"
            }}
          >
            FERMER
          </button>
        )}
      </div>
    </div>
  );
}
