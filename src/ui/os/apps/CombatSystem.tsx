import { useEffect, useMemo, useRef, useState } from "react";
import { getAvatarDisplayName, getPlayerPortrait, loadAvatarProfile } from "../../../game/core/avatarProfile";
import { getEquipmentBonus } from "../../../game/core/equipmentBonus";

// Future expansion: switch to '3D_arena' when 3D combat is implemented.
const combatType = "2D_cards" as "2D_cards" | "3D_arena";

type CombatAction = "Packet Overflow" | "Encrypted Proxy" | "Backdoor Exploit";

type CombatSystemProps = {
  enemyPortrait: "/assets/ui/portraits/Enforcers 1.png" | "/assets/ui/portraits/Enforcers 2.png";
  enemyHpMultiplier?: number;
  enemyDamageMultiplier?: number;
  enemyType?: "standard" | "elite";
  heat?: number;  // If heat > 30%, combat is 20% harder
  /** Called only when combat ends (win/loss) or the player triggers an escape. */
  onClose: () => void;
};

const ACTIONS: { id: CombatAction; label: string; desc: string }[] = [
  { id: "Packet Overflow",  label: "Packet Overflow",  desc: "Inonde le système ennemi. Dégâts aux HP." },
  { id: "Encrypted Proxy",  label: "Encrypted Proxy",  desc: "Réduit les dégâts reçus au prochain tour." },
  { id: "Backdoor Exploit", label: "Backdoor Exploit", desc: "Tentative de coup critique ou debuff ennemi." },
];

export function CombatSystem({
  enemyPortrait,
  enemyHpMultiplier = 1,
  enemyDamageMultiplier = 1,
  enemyType = "standard",
  heat = 0,
  onClose
}: CombatSystemProps) {
  const profile = useMemo(() => loadAvatarProfile(), []);
  const playerName = useMemo(() => getAvatarDisplayName(profile), [profile]);
  const equipBonus = useMemo(() => getEquipmentBonus(profile), [profile]);
  const heatDifficultyMultiplier = heat > 30 ? 1.2 : 1;  // 20% harder if heat > 30%
  const eliteHpMultiplier = enemyType === "elite" ? 2 : 1;
  const initialEnemyHp = Math.max(90, Math.round(110 * enemyHpMultiplier * eliteHpMultiplier));
  const initialPlayerHp = 100 + equipBonus.hpBonus;
  const [playerHp, setPlayerHp]   = useState(initialPlayerHp);
  const [enemyHp, setEnemyHp]     = useState(initialEnemyHp);
  const [proxied, setProxied]      = useState(false);   // Encrypted Proxy: reduces next incoming damage
  const [debuffed, setDebuffed]    = useState(false);   // Backdoor Exploit: enemy dmg halved next turn
  const [log, setLog]              = useState<string[]>([
    `[SYS] Cyber-combat initialisé. ${playerName} connecté.`
  ]);
  const [shakePlayer, setShakePlayer] = useState(false);
  const [shakeEnemy, setShakeEnemy]   = useState(false);
  const [turnLocked, setTurnLocked]   = useState(false);
  const [escapeInput, setEscapeInput] = useState("");
  const escapeRef = useRef<HTMLInputElement | null>(null);

  // combatType is exported for future 3D_arena integration; suppress lint via void.
  void combatType;

  const playerWon  = enemyHp <= 0;
  const combatOver = playerHp <= 0 || playerWon;
  const canClose   = playerWon;   // victoire uniquement — utilisez 'escape' en cas de défaite

  const pushLog = (line: string) =>
    setLog((prev) => [line, ...prev].slice(0, 14));

  const handleEscapeInput = (value: string) => {
    setEscapeInput(value);
    if (value.trim().toLowerCase() === "escape") {
      pushLog(`[SYS] Commande 'escape' acceptée. Déconnexion forcée.`);
      window.setTimeout(onClose, 600);
    }
  };

  // Enemy counterattack fires after each player action.
  const enemyAttack = (proxyActive: boolean, debuffActive: boolean) => {
    window.setTimeout(() => {
      setPlayerHp((current) => {
        if (current <= 0) {
          setTurnLocked(false);
          return current;
        }
        const base = 12 + Math.floor(Math.random() * 10);
        let dmg = debuffActive ? Math.max(2, Math.floor(base * 0.5)) : base;
        dmg = Math.max(2, Math.round(dmg * enemyDamageMultiplier * heatDifficultyMultiplier));
        dmg = proxyActive  ? Math.max(2, Math.floor(dmg  * 0.4)) : dmg;

        const note = [
          proxyActive  ? "Proxy actif"  : "",
          debuffActive ? "Backdoor debuff" : ""
        ].filter(Boolean).join(", ");

        pushLog(
          note
            ? `[ENFORCER] Contre-attaque: ${dmg} dmg système (${note}).`
            : `[ENFORCER] Contre-attaque: ${dmg} dmg système.`
        );
        setShakePlayer(true);
        window.setTimeout(() => setShakePlayer(false), 380);
        return Math.max(0, current - dmg);
      });
      setProxied(false);
      setDebuffed(false);
      setTurnLocked(false);
    }, 480);
  };

  const runAction = (action: CombatAction) => {
    if (turnLocked || combatOver) return;
    setTurnLocked(true);

    const hackBonus = Math.floor(profile.skills.hacking * 0.9);

    if (action === "Packet Overflow") {
      const dmg = 14 + Math.floor(Math.random() * 12) + hackBonus;
      const finalDmg = Math.round(dmg * equipBonus.damageMultiplier);
      setEnemyHp((cur) => Math.max(0, cur - finalDmg));
      pushLog(`[${playerName}] Packet Overflow → ${finalDmg} dmg système.`);
      setShakeEnemy(true);
      window.setTimeout(() => setShakeEnemy(false), 380);
      enemyAttack(proxied, debuffed);
      return;
    }

    if (action === "Encrypted Proxy") {
      setProxied(true);
      pushLog(`[${playerName}] Encrypted Proxy déployé. Mitigation active ce tour.`);
      enemyAttack(true, debuffed);
      return;
    }

    // Backdoor Exploit: 40% base crit + equipment bonus
    const baseCritChance = 0.4 + Math.max(0, Math.min(50, equipBonus.critChance)) / 100;
    const isCrit = Math.random() < baseCritChance;
    if (isCrit) {
      const dmg = 22 + Math.floor(Math.random() * 14) + hackBonus;
      const finalDmg = Math.round(dmg * equipBonus.damageMultiplier);
      setEnemyHp((cur) => Math.max(0, cur - finalDmg));
      pushLog(`[${playerName}] Backdoor Exploit → CRITIQUE: ${finalDmg} dmg système!`);
      setShakeEnemy(true);
      window.setTimeout(() => setShakeEnemy(false), 380);
    } else {
      setDebuffed(true);
      pushLog(`[${playerName}] Backdoor Exploit → Debuff injecté. Enforcer ralenti.`);
    }
    enemyAttack(proxied, true);
  };

  // Auto-focus escape field when combat ends.
  useEffect(() => {
    if (combatOver) escapeRef.current?.focus();
  }, [combatOver]);

  const stateLabel =
    playerHp <= 0 ? "⚠ DEFAITE — SYSTÈME COMPROMIS" :
    enemyHp  <= 0 ? "✓ VICTOIRE — ENFORCER DESYNCHRONISÉ" :
                    "ENGAGEMENT EN COURS";

  return (
    <div className="combat-overlay">
      <section className="combat-panel">
        <header className="combat-header">
          <h2>Cyber-Combat Engine</h2>
          <span className={`combat-state-label ${playerHp <= 0 ? "is-loss" : enemyHp <= 0 ? "is-win" : ""}`}>
            {stateLabel}
          </span>
        </header>

        <div className="combat-main">
          <article className={`combat-card player ${shakePlayer ? "is-shaking" : ""}`}>
            <img src={getPlayerPortrait(profile)} alt={playerName} />
            <strong>{playerName}</strong>
            <div className="combat-hp">
              <span style={{ width: `${(playerHp / initialPlayerHp) * 100}%` }} />
            </div>
            <small>{playerHp} / {initialPlayerHp} HP</small>
          </article>

          <article className={`combat-card enemy ${shakeEnemy ? "is-shaking" : ""}`}>
            <img src={enemyPortrait} alt="Enforcer" className="enforcer-portrait-glitch" />
            <strong>Enforcer UNIT-7</strong>
            <div className="combat-hp">
              <span style={{ width: `${(enemyHp / initialEnemyHp) * 100}%` }} />
            </div>
            <small>{enemyHp} / {initialEnemyHp} HP</small>
          </article>
        </div>

        <div className="combat-actions">
          {ACTIONS.map(({ id, label, desc }) => (
            <button
              key={id}
              type="button"
              title={desc}
              disabled={turnLocked || combatOver}
              onClick={() => runAction(id)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="combat-close"
            disabled={!canClose}
            title={canClose ? "Fermer" : "Combat en cours — tapez 'escape' pour fuir"}
            onClick={canClose ? onClose : undefined}
          >
            Fermer
          </button>
        </div>

        {/* Escape hatch: player types 'escape' to force-close during combat */}
        {!combatOver && (
          <div className="combat-escape-row">
            <span className="combat-escape-label">Commande de fuite :</span>
            <input
              ref={escapeRef}
              className="combat-escape-input"
              value={escapeInput}
              placeholder="escape"
              onChange={(e) => handleEscapeInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        )}

        <div className="combat-log">
          {log.map((line, index) => (
            <p key={`${index}-${line}`}>{line}</p>
          ))}
        </div>
      </section>
    </div>
  );
}
