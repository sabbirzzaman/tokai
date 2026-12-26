import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Pixelify_Sans, Poppins } from "next/font/google";
import { CursorTag } from "@/components/cursor-tag";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const pixelify = Pixelify_Sans({
  variable: "--font-pixelify",
  subsets: ["latin"],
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
  themeColor: "#0c0720",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${pixelify.variable} ${jetbrains.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <CursorTag />
      </body>
    </html>
  );
}
