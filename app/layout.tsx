import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EstateAI | Real Estate Assistant",
  description: "AI-powered real estate lead management and viewing assistant demo.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
