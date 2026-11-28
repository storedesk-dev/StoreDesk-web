"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getMe, isUnauthorized, messageFor, type Me } from "../_lib/api";

/**
 * Who is signed in, read once from `GET /api/v1/portal/me` and shared by the header and the pages.
 * The cookie is httpOnly, so the only way to know is to ask; a 401 simply means signed out.
 */
export type Session =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | ({ status: "signed-in" } & Me);

type SessionContextValue = {
  session: Session;
  /** Asks again; resolves to what it found (null when signed out or failed). */
  refresh: () => Promise<Me | null>;
  /** After sign-out, without a round trip. */
  clear: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: "loading" });

  const refresh = useCallback(async (): Promise<Me | null> => {
    try {
      const me = await getMe();
      setSession({ status: "signed-in", ...me });
      return me;
    } catch (error) {
      setSession(isUnauthorized(error) ? { status: "signed-out" } : { status: "error", message: messageFor(error) });
      return null;
    }
  }, []);

  const clear = useCallback(() => setSession({ status: "signed-out" }), []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(() => ({ session, refresh, clear }), [session, refresh, clear]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function usePortalSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("usePortalSession must be used inside PortalSessionProvider");
  return value;
}
