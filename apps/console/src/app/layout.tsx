import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import { ConsoleSidebar } from "@/components/ConsoleSidebar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-inter",
  display: "swap",
});

const title = process.env.NEXT_PUBLIC_ADMIN_TITLE ?? "Jayla Console";

export const metadata: Metadata = {
  title,
  description: "Jayla admin console",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen antialiased">
        <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col md:flex-row">
          <ConsoleSidebar />
          <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--canvas)] p-4 md:p-8">
            {children}
          </main>
        </div>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}