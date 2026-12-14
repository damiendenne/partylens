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
    <html lang="fr" className={`h-full antialiased ${cookie.variable}`} suppressHydrationWarning>
      <head>
        <meta httpEquiv="content-language" content="fr-FR" />
        <meta name="theme-color" content="#030005" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              var root=document.documentElement;
              var media=window.matchMedia('(prefers-color-scheme: dark)');
              function apply(pref){
                var theme=pref==='dark'||pref==='light'?pref:(media.matches?'dark':'light');
                if (root.dataset.theme && root.dataset.theme !== theme) {
                  root.classList.add('theme-switching');
                  requestAnimationFrame(function(){
                    requestAnimationFrame(function(){root.classList.remove('theme-switching');});
                  });
                }
                root.dataset.theme=theme;
                root.style.colorScheme=theme;
                document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#100b15':'#f9f4f7');
                window.dispatchEvent(new Event('partylens:theme-change'));
              }
              var key='partylens_theme_preference', pref;
              try { pref=localStorage.getItem(key); } catch {}
              apply(pref);
              media.addEventListener('change',function(){apply(pref);});
              window.addEventListener('storage',function(e){
                if(e.key===key||e.key===null){pref=e.newValue;apply(pref);}
              });
              window.addEventListener('partylens:set-theme',function(e){
                pref=e.detail;
                try { localStorage.setItem(key,pref); } catch {}
                apply(pref);
              });
            })()`,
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
