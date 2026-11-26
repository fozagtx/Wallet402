import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";
import { SmoothScroll } from "@/components/smooth-scroll";

const sans = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const DESCRIPTION = "Request money at the speed of thought. Say the invoice, sell what you know, and get paid in USDC on Solana by people and AI agents.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://talktuapay.vercel.app"),
  title: { default: "TalkTuapay", template: "%s · TalkTuapay" },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "TalkTuapay", title: "TalkTuapay: request money at the speed of thought", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "TalkTuapay: request money at the speed of thought", description: DESCRIPTION },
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
