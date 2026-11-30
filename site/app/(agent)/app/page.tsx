import type {Metadata} from "next";
import {Dashboard} from "./Dashboard";
import "./dashboard.css";

export const metadata: Metadata = {
  title: "Your agent",
  description: "The agent's live rules, what it is waiting on its owner for, and the receipt for everything it did.",
};

export default function AppPage() {
  return <Dashboard />;
}
