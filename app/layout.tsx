import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Health Agent",
  description: "食品健康智能体 MVP 工程底座",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
