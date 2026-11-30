"use client";
import {useEffect} from "react";
import {PrivyProvider, usePrivy} from "@privy-io/react-auth";
import type {Auth} from "./Auth";

function Bridge({onChange}: {onChange: (a: Auth) => void}) {
  const {ready, authenticated, user, login, logout, getAccessToken} = usePrivy();
  const who = user?.google?.email ?? user?.email?.address ?? null;
  useEffect(() => {
    onChange({ready, signedIn: authenticated, who, signIn: () => login({loginMethods: ["google"]}), signOut: () => { logout(); }, token: () => getAccessToken()});
  }, [ready, authenticated, who, login, logout, getAccessToken, onChange]);
  return null;
}

export default function PrivyBits({appId, onChange}: {appId: string; onChange: (a: Auth) => void}) {
  return (
    <PrivyProvider appId={appId} config={{loginMethods: ["google"], appearance: {theme: "light", accentColor: "#0649ff"}, embeddedWallets: {ethereum: {createOnLogin: "off"}}}}>
      <Bridge onChange={onChange} />
    </PrivyProvider>
  );
}
