import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDMO 360 Campaign Planner — Connected University",
  description:
    "Agentic admissions campaign planning workbench for Connected University. Plan, review, validate, approve, and simulate launching higher-ed enrollment campaigns.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
