import { pageMetadata } from "@/lib/seoMetadata";

export const metadata = pageMetadata({
  path: "/tutoriel",
  title: "Tutoriel PartyLens | Organiser et animer une soirée",
  description: "Découvre comment créer ta soirée, inviter tes proches par QR code, partager les photos et utiliser le livre d’or, le photobooth et le diaporama.",
  image: "/tutoriel/accueil.png",
});

export default function TutorialLayout({ children }) {
  return children;
}
