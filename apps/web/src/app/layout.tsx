import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { themeScript } from "../lib/theme";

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} bg-background min-h-screen font-sans text-slate-800 antialiased dark:text-slate-100`}
      >
        <Navigation />
        <main id="main-content" className="min-w-0 lg:ml-64">
          {children}
        </main>
      </body>
    </html>
  );
}
