import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Mentions légales | PartyLens France",
  description: "Identité de l’éditeur, coordonnées et informations légales du site PartyLens France.",
  path: "/mentions-legales",
});

export default function ImprintLayout({ children }) { return children; }
