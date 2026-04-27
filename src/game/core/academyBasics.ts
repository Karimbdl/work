export const ACADEMY_BASICS_STORAGE_KEY = "h2s.academy.basics";
export const ACADEMY_BASICS_UPDATED_EVENT = "h2s:academy-basics-updated";

export type AcademyBasicsState = {
  networkingFundamentalsCompleted: boolean;
  osKernelBasicsCompleted: boolean;
  softwareModuleCompleted: boolean;
  defenseModuleCompleted: boolean;
  targetIp: string;
};

const DEFAULT_ACADEMY_STATE: AcademyBasicsState = {
  networkingFundamentalsCompleted: false,
  osKernelBasicsCompleted: false,
  softwareModuleCompleted: false,
  defenseModuleCompleted: false,
  targetIp: "10.77.7.42"
};

export function loadAcademyBasicsState(): AcademyBasicsState {
  if (typeof window === "undefined") {
    return DEFAULT_ACADEMY_STATE;
  }

  const raw = window.localStorage.getItem(ACADEMY_BASICS_STORAGE_KEY);
  if (!raw) {
    return DEFAULT_ACADEMY_STATE;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AcademyBasicsState>;
    return {
      ...DEFAULT_ACADEMY_STATE,
      ...parsed
    };
  } catch {
    return DEFAULT_ACADEMY_STATE;
  }
}

export function saveAcademyBasicsState(state: AcademyBasicsState): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(ACADEMY_BASICS_STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent(ACADEMY_BASICS_UPDATED_EVENT, { detail: state }));
}

export function markNetworkingFundamentalsCompleted(): AcademyBasicsState {
  const state = loadAcademyBasicsState();
  if (state.networkingFundamentalsCompleted) {
    return state;
  }
  const nextState = {
    ...state,
    networkingFundamentalsCompleted: true
  };
  saveAcademyBasicsState(nextState);
  return nextState;
}

export function markOsKernelBasicsCompleted(): AcademyBasicsState {
  const state = loadAcademyBasicsState();
  if (state.osKernelBasicsCompleted) {
    return state;
  }
  const nextState = {
    ...state,
    osKernelBasicsCompleted: true
  };
  saveAcademyBasicsState(nextState);
  return nextState;
}

export function markSoftwareModuleCompleted(): AcademyBasicsState {
  const state = loadAcademyBasicsState();
  if (state.softwareModuleCompleted) return state;
  const nextState = { ...state, softwareModuleCompleted: true };
  saveAcademyBasicsState(nextState);
  return nextState;
}

export function markDefenseModuleCompleted(): AcademyBasicsState {
  const state = loadAcademyBasicsState();
  if (state.defenseModuleCompleted) return state;
  const nextState = { ...state, defenseModuleCompleted: true };
  saveAcademyBasicsState(nextState);
  return nextState;
}

export function academyFlagCompleted(flag: string): boolean {
  const state = loadAcademyBasicsState();
  if (flag === "academy_networking_completed") return state.networkingFundamentalsCompleted;
  if (flag === "academy_os_completed")          return state.osKernelBasicsCompleted;
  if (flag === "academy_software_completed")    return state.softwareModuleCompleted;
  if (flag === "academy_defense_completed")     return state.defenseModuleCompleted;
  return false;
}
