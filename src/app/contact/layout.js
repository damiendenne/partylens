import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Contacter PartyLens | Photobooth et animations photo",
  description: "Une question sur la location de photobooth, les tarifs ou les animations photo PartyLens ? Contactez-nous pour préparer votre événement.",
  path: "/contact",
});

export default function ContactLayout({ children }) { return children; }
