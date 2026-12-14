import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Location de photobooth à Fégréac et alentours | PartyLens",
  description: "Louez un photobooth numérique PartyLens pour votre mariage, anniversaire ou soirée. Réservation en ligne, choix des options, livraison et installation autour de Fégréac.",
  path: "/location-photobooth",
});

const serviceJsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Location de photobooth numérique PartyLens",
  serviceType: "Location de borne photo numérique pour événements",
  description: "Location 24 h d’un photobooth numérique avec iPad, livraison, installation et récupération. Options disponibles selon le récapitulatif de réservation.",
  provider: {
    "@type": "LocalBusiness",
    name: "PartyLens France",
    url: "https://www.partylens.fr",
    telephone: "+33787016077",
    email: "contact@partylens.fr",
    address: {
      "@type": "PostalAddress",
      streetAddress: "30 Trouhel",
      postalCode: "44460",
      addressLocality: "Fégréac",
      addressCountry: "FR",
    },
  },
  areaServed: { "@type": "Place", name: "Fégréac et alentours, selon le temps de trajet calculé lors de la réservation" },
  offers: {
    "@type": "Offer",
    url: "https://www.partylens.fr/location-photobooth",
    price: "159",
    priceCurrency: "EUR",
    description: "Tarif de base pour 24 heures, hors frais de trajet et options.",
  },
};

export default function RentalLayout({ children }) {
  return <>{children}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }} /></>;
}
