export type TerminalOpenPayload = {
  terminalId: string;
  source: "computer";
  sceneKey: string;
};

export type TerminalMessagePayload = {
  from: string;
  text: string;
};

export type SystemCrashPayload = {
  reason: "identity-corruption";
  checklist: string[];
  finalMessage: string;
};

export type IdentityCreatedPayload = {
  fullName: string;
};

export type MessengerSeedPayload = {
  text: string;
};

export type EnforcerDetectedPayload = {
  enemyPortrait: "/assets/ui/portraits/Enforcers 1.png" | "/assets/ui/portraits/Enforcers 2.png";
  threatLevel: "medium" | "high";
};

export type GameEventMap = {
  "terminal:open": TerminalOpenPayload;
  "terminal:close": undefined;
  "terminal:message": TerminalMessagePayload;
  "pc:open": undefined;
  "pc:close": undefined;
  "system:crash": SystemCrashPayload;
  "identity:created": IdentityCreatedPayload;
  "messenger:seed": MessengerSeedPayload;
  "enforcer:detected": EnforcerDetectedPayload;
  "hope:dialog": undefined;
};

type EventKey = keyof GameEventMap;
type Handler<T extends EventKey> = (payload: GameEventMap[T]) => void;

class TypedEventBus {
  private target = new EventTarget();
  private listenerMap = new Map<Function, EventListener>();

  on<T extends EventKey>(type: T, handler: Handler<T>): void {
    const wrapped: EventListener = (event: Event) => {
      const customEvent = event as CustomEvent<GameEventMap[T]>;
      handler(customEvent.detail);
    };

    this.listenerMap.set(handler, wrapped);
    this.target.addEventListener(type, wrapped);
  }

  off<T extends EventKey>(type: T, handler: Handler<T>): void {
    const wrapped = this.listenerMap.get(handler);
    if (!wrapped) {
      return;
    }

    this.target.removeEventListener(type, wrapped);
    this.listenerMap.delete(handler);
  }

  emit<T extends EventKey>(type: T, payload: GameEventMap[T]): void {
    const event = new CustomEvent<GameEventMap[T]>(type, { detail: payload });
    this.target.dispatchEvent(event);
  }
}

export const eventBus = new TypedEventBus();
