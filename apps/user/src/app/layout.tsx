import type { ReactNode } from "react";

type RootLayoutProps = {
  children: ReactNode;
};

/** Root shell — locale HTML attrs live in `[locale]/layout.tsx`. */
export default function RootLayout({ children }: RootLayoutProps) {
  return children;
}
