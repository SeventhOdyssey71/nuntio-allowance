import {AuthProvider} from "./app/Auth";

// One sign-in provider for the sign-in page and the dashboard, so moving from one to the other
// keeps the same Privy session instead of starting it again.
export default function AgentLayout({children}: {children: React.ReactNode}) {
  return <AuthProvider>{children}</AuthProvider>;
}
