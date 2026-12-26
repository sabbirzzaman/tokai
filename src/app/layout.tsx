import type { Metadata, Viewport } from "next";
import { SITE } from "@/lib/brand";
import { Chakra_Petch, JetBrains_Mono, Tilt_Neon } from "next/font/google";
import { SyncOnVisit } from "@/components/account/sync-on-visit";
import { CursorTag } from "@/components/cursor-tag";
import { ACCOUNTS_ON } from "@/lib/account-config";
import "./globals.css";

const chakra = Chakra_Petch({
  variable: "--font-chakra",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const tilt = Tilt_Neon({
  variable: "--font-tilt",
  subsets: ["latin"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(`https://${SITE}`),
  title: {
    default: "TokAi: is your AI plan worth it?",
    template: "%s – TokAi",
  },
  description:
    "See what your coding agent would cost at API prices next to what you pay, plus weekly, monthly and yearly stats across ChatGPT, Claude and your coding tools. Your chats never leave your device.",
};

export const viewport: Viewport = {
  themeColor: "#07070f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${chakra.variable} ${tilt.variable} ${jetbrains.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        {children}
        <CursorTag />
        {ACCOUNTS_ON && <SyncOnVisit />}
      </body>
    </html>
  );
}
