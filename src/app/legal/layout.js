import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Informations légales PartyLens | CGU, CGV et mentions légales",
  description: "Consultez les conditions générales d’utilisation, conditions générales de vente et mentions légales de PartyLens France.",
  path: "/legal",
});

export default function LegalLayout({ children }) { return children; }
