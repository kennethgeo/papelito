import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./paper.css";
import "./workshop.css";
import "./themes.css";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { VersionWatcher } from "@/components/VersionWatcher";
import { SHARE_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

const PREFERENCES_SCRIPT = `try{var p=JSON.parse(localStorage.getItem('papelito-accessibility')||'{}'),d=document.documentElement.dataset;d.largeText=String(p.large===true);d.highContrast=String(p.contrast===true);d.reducedMotion=String(p.motion===true);}catch(e){}`;

// Defaults for every page. Pages offered to search engines add their
// canonical address; pages behind private links keep these generic words.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", locale: "es_CR", siteName: SITE_NAME, title: SITE_TITLE, description: SITE_DESCRIPTION, images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION, images: [SHARE_IMAGE.url] },
  manifest: "/manifest.webmanifest",
  applicationName: "Papelito",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Papelito",
  },
  icons: {
    icon: "/icon-192.svg",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#46245D",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Applied before the first paint so text size, contrast and motion
            preferences do not flash; same logic as public/preferences.js. */}
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        {children}
        <ServiceWorkerRegister />
        <VersionWatcher />
      </body>
    </html>
  );
}
