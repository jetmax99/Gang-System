import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ghostgang | Gang System",
  description: "ระบบจัดการแก๊ง GTA V RP แบบเรียลไทม์",
  icons: {
    icon: [{ url: "/gang-icon.png", type: "image/png" }],
    shortcut: [{ url: "/gang-icon.png", type: "image/png" }],
    apple: [{ url: "/gang-icon.png", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}