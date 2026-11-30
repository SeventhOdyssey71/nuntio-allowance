"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect} from "react";
import {useAuth} from "../app/Auth";
import {Dither} from "../../components/Dither";
import {Logo, NuntioMark} from "../../components/Logo";

const STEPS = [
  ["Sign in with your email", "No password and no wallet to set up. Privy sends you a one-time code."],
  ["Ask the agent for something", "Buy a book, read a page, save a note. It proposes; the rules decide."],
  ["See every decision", "Allowed, waiting for the owner, or refused, each with a receipt."],
];

export function Onboarding() {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => { if (auth.signedIn) router.replace("/app"); }, [auth.signedIn, router]);
  return (
    <div className="start">
      <aside className="story" aria-label="How Allowance works">
        <Dither cell={6} blobs={[[0.2, 1.05, 0.55], [0.85, 0.95, 0.45]]} />
        <div className="story-in">
          <Link href="/" className="story-home"><NuntioMark size={28} color="#ffffff" /><span>nuntio</span></Link>
          <h2>Your agent can spend. Your rules decide.</h2>
          <ol>
            {STEPS.map(([t, d], i) => <li key={t}><span className="n">0{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}
          </ol>
        </div>
      </aside>
      <main className="panel">
        <div className="card">
          <Logo size={30} sub="Allowance" />
          <h1>Welcome to Allowance</h1>
          <p className="lede">Sign in with your email to use the live agent. Everything it does is public to read. Signed in, you can ask it for things; anything outside its rules waits for its owner.</p>
          {auth.signedIn ? (
            <p className="status" role="status">Signed in as {auth.who ?? "you"}. <Link href="/app">Opening the agent…</Link></p>
          ) : (
            <div className="actions">
              <button type="button" className="primary" onClick={() => auth.signIn("email")} disabled={!auth.ready} aria-busy={!auth.ready}>{auth.ready ? "Continue with email" : "Loading sign-in"}</button>
              <div className="or"><span>or</span></div>
              <button type="button" className="secondary" onClick={() => auth.signIn("google")} disabled={!auth.ready}>Continue with Google</button>
            </div>
          )}
          <ul className="facts">
            <li>10 requests a day for each person</li>
            <li>Purchases run in test mode: no card is charged</li>
            <li>Approvals and rule changes stay with the agent’s owner</li>
          </ul>
          <p className="small"><Link href="/app">Just look around first</Link> · <Link href="/">Back to the home page</Link></p>
        </div>
      </main>
    </div>
  );
}
