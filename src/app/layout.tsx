import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";
import { SmoothScroll } from "@/components/smooth-scroll";

const sans = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const DESCRIPTION = "Spending cards for AI agents. Pay USDC on Solana, get a real Visa card number in ~60 seconds.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://getwallet402.vercel.app"),
  title: { default: "Wallet402", template: "%s · Wallet402" },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Wallet402", title: "Wallet402: spending cards for AI agents", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "Wallet402: spending cards for AI agents", description: DESCRIPTION },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SmoothScroll>
          <Providers>
            <Shell>{children}</Shell>
          </Providers>
        </SmoothScroll>
      </body>
    </html>
  );
}
