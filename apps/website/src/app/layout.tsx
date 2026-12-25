import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bot Cloud",
  description:
    "A WhatsApp-integrated platform for operating user-configured virtual bot setups."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
