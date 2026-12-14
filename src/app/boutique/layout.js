import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  title: "Boutique PartyLens | Options et souvenirs photo",
  description: "Retrouvez les produits et options PartyLens pour compléter votre événement et conserver vos souvenirs photo.",
  path: "/boutique",
});

export default function ShopLayout({ children }) { return children; }
