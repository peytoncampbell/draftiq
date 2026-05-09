import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DraftIQ",
  description: "Personalized League of Legends draft assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
