import type { Metadata } from "next";
import "./globals.css";

const title = process.env.NEXT_PUBLIC_ADMIN_TITLE ?? "AdminConsole";

export const metadata: Metadata = {
  title,
  description: "Admin dashboard for listings moderation",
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
