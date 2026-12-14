import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Conditions générales d’utilisation | PartyLens",
  description: "Lisez les conditions générales d’utilisation de PartyLens et les règles applicables à votre espace événementiel.",
  path: "/cgu",
});

export default function TermsLayout({ children }) { return children; }
