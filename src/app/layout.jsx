import "./globals.css";
import "./lyjy-ad.css";
import SiteChrome from "@/components/SiteChrome";
import { cookie } from "@/config/fonts";

const siteUrl = "https://www.partylens.fr";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: "PartyLens | Photobooth et animations photo pour vos événements",
  description:
    "Animez mariage, anniversaire et soirée avec PartyLens : photobooth, galerie photo par QR code, diaporama live, livre d’or vocal et location de borne photo.",
  applicationName: "PartyLens",
  authors: [{ name: "PartyLens France" }],
  creator: "PartyLens France",
  publisher: "PartyLens France",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: siteUrl,
    siteName: "PartyLens",
    title: "PartyLens | Photobooth et animations photo",
    description:
      "Photobooth, galerie photo par QR code, diaporama live et livre d’or vocal pour mariage, anniversaire et événement.",
    images: [{ url: "/photobooth-location-1.jpg", alt: "Photobooth PartyLens installé dans une salle de réception" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PartyLens | Photobooth et animations photo",
    description: "Des souvenirs interactifs pour vos mariages, anniversaires et soirées.",
    images: ["/photobooth-location-1.jpg"],
  },
  icons: {
    icon: [{ url: "/icon.png?v=2", type: "image/png" }],
    shortcut: "/icon.png?v=2",
    apple: "/icon.png?v=2",
  },
  category: "événementiel",
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "PartyLens France",
  url: siteUrl,
  logo: `${siteUrl}/logo-partylens.png`,
  image: `${siteUrl}/photobooth-location-1.jpg`,
  description:
    "PartyLens propose une plateforme d’animations photo pour événements et un service de location de photobooth avec livraison et installation autour de Fégréac.",
  telephone: "+33787016077",
  email: "contact@partylens.fr",
  address: {
    "@type": "PostalAddress",
    streetAddress: "30 Trouhel",
    postalCode: "44460",
    addressLocality: "Fégréac",
    addressCountry: "FR",
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "PartyLens",
  url: siteUrl,
  inLanguage: "fr-FR",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`h-full antialiased ${cookie.variable}`}>
      <head>
        <meta httpEquiv="content-language" content="fr-FR" />
        <meta name="theme-color" content="#030005" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=document.cookie.match(/(?:^|; )partylens_theme=([^;]+)/);var t=m?decodeURIComponent(m[1]):'dark';var apply=function(v){document.documentElement.dataset.theme=v;document.documentElement.style.colorScheme=v==='light'?'light':'dark';localStorage.setItem('partylens_dark_mode',JSON.stringify(v==='dark'));document.cookie='partylens_theme='+v+'; path=/; max-age=31536000; SameSite=Lax';};apply(t);document.addEventListener('click',function(e){var b=e.target.closest('[aria-label="Changer le mode d\\'affichage"]');if(!b)return;apply(document.documentElement.dataset.theme==='light'?'dark':'light');},true)}catch(e){document.documentElement.dataset.theme='dark';}})()`,
          }}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
      </head>
      <body className="min-h-full flex flex-col relative bg-[#030005]">
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
