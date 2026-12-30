import type { Metadata } from "next";
import {
  Archivo,
  Hanken_Grotesk,
  IBM_Plex_Mono,
  Schibsted_Grotesk,
} from "next/font/google";
import { APP_CONFIG } from "@/config/app.config";
import { InkTransitionProvider } from "@/components/motion/InkTransitionProvider";
import "./globals.css";

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  weight: "variable",
  display: "swap",
});

const schibstedGrotesk = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-schibsted",
  weight: "variable",
  display: "swap",
});

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  weight: "variable",
  axes: ["wdth"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  display: "swap",
  preload: false,
});

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://salon-demo.theaveniq.site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${APP_CONFIG.productName} — Salon Management SaaS`,
    template: `%s | ${APP_CONFIG.productName}`,
  },
  description: APP_CONFIG.description,
  openGraph: {
    type: "website",
    siteName: "Ayandeep Salon",
    images: [
      {
        url: "/images/og-preview.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Ayandeep Salon — Hair, skin, and grooming studio in Kolkata",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/images/og-preview.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${hankenGrotesk.variable} ${schibstedGrotesk.variable} ${archivo.variable} ${ibmPlexMono.variable}`}
    >
      <body className="font-sans antialiased bg-ivory text-deep-espresso">
        {children}
        <InkTransitionProvider />
      </body>
    </html>
  );
}
