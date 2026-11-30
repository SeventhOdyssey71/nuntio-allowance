import type {Metadata, Viewport} from "next";
import localFont from "next/font/local";
import "./globals.css";

const neue = localFont({
  src: [
    {path: "./fonts/NeueMontreal-Regular.woff2", weight: "400", style: "normal"},
    {path: "./fonts/NeueMontreal-Medium.woff2", weight: "500", style: "normal"},
  ],
  variable: "--font-neue",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nuntio.finance"),
  title: {default: "Allowance · a personal agent with an allowance", template: "%s · Allowance"},
  description: "A personal agent on a Fly.io Sprite. The agent proposes, your rules decide, and Jev checks it's what you meant. Every action leaves a receipt.",
  openGraph: {
    title: "Allowance · a personal agent with an allowance",
    description: "The agent proposes. Your rules decide. Jev checks it's what you meant. Built on Fly.io Sprites for Hacksgiving 2026.",
    url: "https://nuntio.finance",
    siteName: "Allowance",
    type: "website",
  },
  twitter: {card: "summary"},
};

export const viewport: Viewport = {themeColor: "#ffffff"};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="en" className={neue.variable}>
      <body>{children}</body>
    </html>
  );
}
