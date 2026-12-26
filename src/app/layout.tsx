import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "TokAi: is your AI plan worth it?",
    template: "%s – TokAi",
  },
  description:
    "See what your coding agent would cost at API prices next to what you pay, plus weekly, monthly and yearly stats across ChatGPT, Claude and your coding tools. Your chats never leave your device.",
};

export const viewport: Viewport = {
  themeColor: "#f4f5f9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${jetbrains.variable} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
