import "./globals.css";
import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AccountProvider } from "@/components/layout/Account";
import Shell from "@/components/Navbar";
export const metadata: Metadata = {
  title: "PhishGuard | Phishing scanner",
  description: "Check URLs, emails and documents for signs of phishing.",
  manifest: "/manifest.json",
  referrer: "no-referrer",
};
export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable + " " + GeistMono.variable}>
      <body>
        <AccountProvider>
          <Shell>{children}</Shell>
        </AccountProvider>
      </body>
    </html>
  );
}
