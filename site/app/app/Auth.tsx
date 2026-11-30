"use client";
import dynamic from "next/dynamic";
import {createContext, useCallback, useContext, useState} from "react";

export type Auth = {ready: boolean; signedIn: boolean; who: string | null; signIn: () => void; signOut: () => void; token: () => Promise<string | null>};
const none: Auth = {ready: false, signedIn: false, who: null, signIn: () => {}, signOut: () => {}, token: async () => null};
const AuthContext = createContext<Auth>(none);
export const useAuth = () => useContext(AuthContext);

// Google sign-in through Nuntio's Privy app, loaded in the browser only so the page stays static.
const PrivyBits = dynamic(() => import("./PrivyBits"), {ssr: false});

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [auth, setAuth] = useState<Auth>(none);
  const onChange = useCallback((a: Auth) => setAuth(a), []);
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
  return (
    <AuthContext.Provider value={auth}>
      {appId && <PrivyBits appId={appId} onChange={onChange} />}
      {children}
    </AuthContext.Provider>
  );
}
