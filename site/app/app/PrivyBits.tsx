"use client";
import {useEffect, useRef} from "react";
import {PrivyProvider, usePrivy} from "@privy-io/react-auth";
import type {Auth} from "./Auth";

function Bridge({onChange}: {onChange: (a: Auth) => void}) {
  const {ready, authenticated, user, login, logout, getAccessToken} = usePrivy();
  const who = user?.email?.address ?? user?.google?.email ?? null;
  // Privy returns new function references on every render: read them through a ref and report only
  // when the sign-in state itself changes, or the two providers would update each other forever.
  const fns = useRef({login, logout, getAccessToken});
  fns.current = {login, logout, getAccessToken};
  useEffect(() => {
    onChange({
      ready, signedIn: authenticated, who,
      signIn: (m) => fns.current.login(m ? {loginMethods: [m]} : undefined),
      signOut: () => { fns.current.logout(); },
      token: () => fns.current.getAccessToken(),
    });
  }, [ready, authenticated, who, onChange]);
  return null;
}

export default function PrivyBits({appId, onChange}: {appId: string; onChange: (a: Auth) => void}) {
  return (
    <PrivyProvider appId={appId} config={{loginMethods: ["email", "google"], appearance: {theme: "light", accentColor: "#0649ff", landingHeader: "Sign in to Allowance"}, embeddedWallets: {ethereum: {createOnLogin: "off"}}}}>
      <Bridge onChange={onChange} />
    </PrivyProvider>
  );
}
