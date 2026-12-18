import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono, Outfit } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AppProvider } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import { WallboardProvider } from "@/components/wallboard";
import { MotionProvider } from "@/components/motion";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["600", "700", "800", "900"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "WAVE 2.0 — ViciDial Analytics, Telemetry & API Gateway",
  description:
    "Connect any ViciDial server with URL, username, and password to automatically discover allowed API permissions, monitor live agents, inspect reports, and query unified JSON telemetry.",
};

const THEME_BOOTSTRAP = `try{var t=window.localStorage.getItem('vicipulse-theme');if(t==='classic'){document.documentElement.classList.remove('vp-broadcast');}else{document.documentElement.classList.add('vp-broadcast');}}catch(e){document.documentElement.classList.add('vp-broadcast');}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${outfit.variable} vp-broadcast`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="font-sans bg-[#f6f8fb] text-[#0f172a] antialiased selection:bg-[#3366cc]/15 selection:text-[#1e3a8a]">
        <ThemeProvider>
          <MotionProvider>
            <AppProvider>
              <WallboardProvider>
                <AppShell>{children}</AppShell>
              </WallboardProvider>
            </AppProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
