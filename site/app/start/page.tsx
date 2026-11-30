import type {Metadata} from "next";
import {AuthProvider} from "../app/Auth";
import {Onboarding} from "./Onboarding";
import "./start.css";

export const metadata: Metadata = {title: "Sign in", description: "Sign in with your email to use Allowance, a personal agent with an allowance."};

export default function StartPage() {
  return <AuthProvider eager><Onboarding /></AuthProvider>;
}
