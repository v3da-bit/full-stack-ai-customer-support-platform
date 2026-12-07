import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: "%s | AI Support Platform",
    default: "AI Support Platform",
  },
  description:
    "Intelligent customer support powered by AI. Get instant answers from your knowledge base with RAG-powered responses.",
  keywords: ["customer support", "AI", "helpdesk", "chatbot", "knowledge base"],
  authors: [{ name: "AI Support Platform" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    title: "AI Support Platform",
    description: "Intelligent customer support powered by AI",
    siteName: "AI Support Platform",
  },
  robots: {
    index: true,
    follow: true,
  },
};

import { Navigation } from "../components/navigation";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} flex min-h-screen flex-col bg-slate-950 font-sans text-slate-100 antialiased`}
      >
        <Navigation />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
