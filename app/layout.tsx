import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RevoEstate | Intelligent Real Estate Operations",
  description: "RevoEstate is an intelligent real estate operations platform for managing properties, leads, agents and viewings.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
