import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Overpass, Overpass_Mono } from "next/font/google";
import { profile } from "@/content/profile";
import { Motion } from "@/components/ui";
import "./globals.css";

// Overpass descends from the lettering on road signs, which suits a site drawn as a transit map.
const sign = Overpass({ subsets: ["latin", "latin-ext"], variable: "--font-sign" });
const mono = Overpass_Mono({ subsets: ["latin"], variable: "--font-sign-mono" });
const title = `${profile.name}, ${profile.role}`;
export const metadata: Metadata = {
  metadataBase: new URL(profile.url), title, description: `${profile.intro} Explore how they work through live simulations.`,
  alternates: { canonical: "/" }, icons: { icon: "/favicon.svg" },
  openGraph: { title, description: profile.intro, url: profile.url, type: "profile", images: [{ url: "/social.png", width: 1200, height: 630, alt: `${title}, above a transit map with five coloured lines` }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#edf2f4" }, { media: "(prefers-color-scheme: dark)", color: "#101a23" }] };
const person = { "@context": "https://schema.org", "@type": "Person", name: profile.name, jobTitle: profile.role, url: profile.url, sameAs: [profile.github, profile.linkedin], knowsAbout: profile.stack };
// Runs before the first paint, so a remembered choice never flashes the other mode.
const theme = `try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sign.variable} ${mono.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
        <Motion>{children}</Motion>
      </body>
    </html>
  );
}
