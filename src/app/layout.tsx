import type { Metadata, Viewport } from "next";
import { Anybody, Familjen_Grotesk } from "next/font/google";
import { links, person, siteUrl } from "@/content/site";
import "lenis/dist/lenis.css";
import "./globals.css";

const anybody = Anybody({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-anybody" });
const familjen = Familjen_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-familjen" });

const title = `${person.name}, ${person.role}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: `%s | ${person.name}` },
  description: person.metaDescription,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", title, description: person.metaDescription, siteName: person.name },
  twitter: { card: "summary_large_image", title, description: person.metaDescription },
};

export const viewport: Viewport = { themeColor: "#30112d", width: "device-width", initialScale: 1 };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: person.name,
  jobTitle: person.role,
  url: siteUrl,
  email: `mailto:${links.email}`,
  sameAs: [links.linkedin, links.githubUsername && `https://github.com/${links.githubUsername}`].filter(Boolean),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-lights="off" className={`${anybody.variable} ${familjen.variable}`} suppressHydrationWarning>
      <body className="grain">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
