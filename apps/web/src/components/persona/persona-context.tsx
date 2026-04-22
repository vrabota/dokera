import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Persona =
  | { kind: "admin" }
  | { kind: "physician"; physicianId: string; physicianName: string };

const STORAGE_KEY = "dokera.persona";
const ADMIN: Persona = { kind: "admin" };

type PersonaContextValue = {
  persona: Persona;
  setPersona: (next: Persona) => void;
  ready: boolean;
};

const PersonaContext = createContext<PersonaContextValue | null>(null);

function readFromStorage(): Persona {
  if (typeof window === "undefined") return ADMIN;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ADMIN;
    const parsed = JSON.parse(raw) as Persona;
    if (parsed.kind === "admin") return ADMIN;
    if (
      parsed.kind === "physician" &&
      typeof parsed.physicianId === "string" &&
      typeof parsed.physicianName === "string"
    ) {
      return parsed;
    }
    return ADMIN;
  } catch {
    return ADMIN;
  }
}

export function PersonaProvider({ children }: { children: ReactNode }) {
  const [persona, setPersonaState] = useState<Persona>(ADMIN);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPersonaState(readFromStorage());
    setReady(true);
  }, []);

  const setPersona = useCallback((next: Persona) => {
    setPersonaState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore write failures (private mode, quota, etc.)
    }
  }, []);

  const value = useMemo(() => ({ persona, setPersona, ready }), [persona, setPersona, ready]);

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}

export function usePersona() {
  const ctx = useContext(PersonaContext);
  if (!ctx) throw new Error("usePersona must be used inside <PersonaProvider>");
  return ctx;
}
