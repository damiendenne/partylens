import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Conditions générales de vente | PartyLens",
  description: "Consultez les tarifs, modalités de commande et conditions de vente des services PartyLens.",
  path: "/cgv",
});

export default function SalesTermsLayout({ children }) { return children; }
