"use client";
import dynamic from "next/dynamic";
import {usePathname} from "next/navigation";
import {createContext, useCallback, useContext, useEffect, useState} from "react";

export type Method = "email" | "google";
export type Auth = {ready: boolean; signedIn: boolean; who: string | null; signIn: (m?: Method) => void; signOut: () => void; token: () => Promise<string | null>};
const AuthContext = createContext<Auth>({ready: true, signedIn: false, who: null, signIn: () => {}, signOut: () => {}, token: async () => null});
export const useAuth = () => useContext(AuthContext);

// Sign-in through Nuntio's Privy app (email or Google). Privy loads only where it's needed: at once on
// the sign-in page, and on the dashboard only for people who signed in before. Once loaded it stays
// loaded while you move between the two pages (one provider in the shared layout).
const PrivyBits = dynamic(() => import("./PrivyBits"), {ssr: false});

export function AuthProvider({children}: {children: React.ReactNode}) {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
  const eager = usePathname() === "/start";
  const [load, setLoad] = useState(eager);
  useEffect(() => { if (eager) setLoad(true); }, [eager]);
  const [wants, setWants] = useState<Method | null | undefined>(undefined);
  const [auth, setAuth] = useState<Auth | null>(null);
  useEffect(() => {
    try { if (Object.keys(localStorage).some((k) => k.startsWith("privy:"))) setLoad(true); } catch {}
  }, []);
  const onChange = useCallback((a: Auth) => setAuth(a), []);
  useEffect(() => {
    if (wants !== undefined && auth?.ready && !auth.signedIn) { auth.signIn(wants ?? undefined); setWants(undefined); }
  }, [wants, auth]);
  const value: Auth = auth ?? {ready: !eager, signedIn: false, who: null, signIn: (m) => { setLoad(true); setWants(m ?? null); }, signOut: () => {}, token: async () => null};
  return (
    <AuthContext.Provider value={value}>
      {appId && load && <PrivyBits appId={appId} onChange={onChange} />}
      {children}
    </AuthContext.Provider>
  );
}
